-- =============================================================================
-- Professor participante, etapa 3: recados do professor e sininho de avisos
-- -----------------------------------------------------------------------------
-- * O professor escreve para um aluno aprovado ou manda um aviso para uma
--   turma inteira (vira uma linha por aluno aprovado da turma, com o mesmo
--   "envio").
-- * O que o professor manda fica registrado: não há update nem delete para
--   ninguém. Só a hora da leitura muda, e só por função, do próprio aluno.
-- * O aluno lê só os seus; o professor lê todos. Colegas não veem nada.
-- * meus_avisos() junta, para o sininho, os recados do professor e as
--   respostas aos recados que o aluno mandou na COPED.
-- =============================================================================

create table public.mensagens_do_professor (
  id bigint generated always as identity primary key,
  envio uuid not null default gen_random_uuid(),
  professor_id uuid not null references public.perfis (id) on delete cascade,
  aluno_id uuid not null references public.perfis (id) on delete cascade,
  -- Nome da turma quando é aviso para a turma toda; null quando é só para o aluno.
  turma text,
  texto text not null check (char_length(texto) between 1 and 600),
  criado_em timestamptz not null default now(),
  lida_em timestamptz
);

create index mensagens_do_professor_aluno_idx on public.mensagens_do_professor (aluno_id, criado_em desc);
create index mensagens_do_professor_envio_idx on public.mensagens_do_professor (envio);

comment on table public.mensagens_do_professor is
  'Recados e avisos que o professor manda aos alunos. Registrados: sem editar nem apagar.';

alter table public.mensagens_do_professor enable row level security;
revoke all on public.mensagens_do_professor from anon, authenticated;
grant select on public.mensagens_do_professor to authenticated;
create policy "mensagem do professor: aluno lê as suas, professor lê todas" on public.mensagens_do_professor
  for select to authenticated
  using (aluno_id = (select auth.uid()) or (select privado.eh_professor()));

-- Ninguém muda o texto nem apaga, nem a função de serviço por engano.
create or replace function privado.mensagem_do_professor_registrada()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    -- Só some junto com a conta do aluno ou do professor (on delete cascade).
    if exists (select 1 from public.perfis where id = old.aluno_id)
       and exists (select 1 from public.perfis where id = old.professor_id) then
      raise exception 'Recado do professor não pode ser apagado.' using errcode = '42501';
    end if;
    return old;
  end if;
  if new.texto is distinct from old.texto or new.aluno_id is distinct from old.aluno_id
     or new.professor_id is distinct from old.professor_id or new.turma is distinct from old.turma
     or new.criado_em is distinct from old.criado_em or new.envio is distinct from old.envio then
    raise exception 'Recado do professor não pode ser editado.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger mensagem_do_professor_registrada
  before update or delete on public.mensagens_do_professor
  for each row execute function privado.mensagem_do_professor_registrada();

-- -----------------------------------------------------------------------------
-- Professor: escrever
-- -----------------------------------------------------------------------------
create or replace function privado.texto_do_recado_do_professor(p_texto text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := btrim(coalesce(p_texto, ''));
begin
  if char_length(v) = 0 then
    raise exception 'Escreva o recado antes de enviar.' using errcode = '22023';
  end if;
  if char_length(v) > 600 then
    raise exception 'O recado pode ter no máximo 600 letras.' using errcode = '22023';
  end if;
  return v;
end;
$$;

create or replace function public.mandar_recado_ao_aluno(p_aluno uuid, p_texto text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_texto text;
  v_envio uuid := gen_random_uuid();
begin
  perform privado.exigir_professor();
  v_texto := privado.texto_do_recado_do_professor(p_texto);
  if not exists (
    select 1 from public.perfis p
    join public.matriculas m on m.aluno_id = p.id and m.status = 'aprovado'
    where p.id = p_aluno and p.papel = 'aluno'
  ) then
    raise exception 'Aluno não encontrado entre os aprovados.' using errcode = 'P0002';
  end if;
  insert into public.mensagens_do_professor (envio, professor_id, aluno_id, texto)
  values (v_envio, (select auth.uid()), p_aluno, v_texto);
  return v_envio;
end;
$$;

create or replace function public.mandar_aviso_a_turma(p_turma bigint, p_texto text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_texto text;
  v_nome text;
  v_quantos integer;
begin
  perform privado.exigir_professor();
  v_texto := privado.texto_do_recado_do_professor(p_texto);
  select nome into v_nome from public.turmas where id = p_turma;
  if v_nome is null then
    raise exception 'Turma não encontrada.' using errcode = 'P0002';
  end if;
  insert into public.mensagens_do_professor (envio, professor_id, aluno_id, turma, texto)
  select e.envio, (select auth.uid()), a.aluno_id, v_nome, v_texto
  from (select gen_random_uuid() as envio) e
  cross join (
    select distinct m.aluno_id
    from public.matriculas m
    join public.turma_disciplinas td on td.id = m.turma_disciplina_id
    join public.perfis p on p.id = m.aluno_id and p.papel = 'aluno'
    where td.turma_id = p_turma and m.status = 'aprovado'
  ) a;
  get diagnostics v_quantos = row_count;
  if v_quantos = 0 then
    raise exception 'Essa turma ainda não tem alunos aprovados.' using errcode = '22023';
  end if;
  return v_quantos;
end;
$$;

-- Para escolher o destino: alunos aprovados e turmas com alunos aprovados.
create or replace function public.destinos_dos_recados()
returns table (tipo text, id text, rotulo text, detalhe text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_professor();
  return query
    select 'turma'::text, t.id::text, t.nome,
      count(distinct m.aluno_id)::text || ' alunos'
    from public.turmas t
    join public.turma_disciplinas td on td.turma_id = t.id
    join public.matriculas m on m.turma_disciplina_id = td.id and m.status = 'aprovado'
    join public.perfis p on p.id = m.aluno_id and p.papel = 'aluno'
    where t.ativa
    group by t.id, t.nome
    union all
    select 'aluno'::text, p.id::text, p.nome,
      coalesce(p.apelido || ' · ', '') || string_agg(distinct t.nome, ', ' order by t.nome)
    from public.perfis p
    join public.matriculas m on m.aluno_id = p.id and m.status = 'aprovado'
    join public.turma_disciplinas td on td.id = m.turma_disciplina_id
    join public.turmas t on t.id = td.turma_id
    where p.papel = 'aluno'
    group by p.id, p.nome, p.apelido
    order by 1 desc, 3;
end;
$$;

-- Enviados: um item por envio, com quantos já leram.
create or replace function public.recados_enviados_pelo_professor()
returns table (envio uuid, turma text, aluno_nome text, aluno_apelido text, texto text,
  criado_em timestamptz, total integer, lidas integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_professor();
  return query
    select m.envio, max(m.turma),
      case when max(m.turma) is null then max(p.nome) end,
      case when max(m.turma) is null then max(p.apelido) end,
      max(m.texto), min(m.criado_em), count(*)::int, count(m.lida_em)::int
    from public.mensagens_do_professor m
    join public.perfis p on p.id = m.aluno_id
    group by m.envio
    order by min(m.criado_em) desc
    limit 50;
end;
$$;

-- -----------------------------------------------------------------------------
-- Aluno: sininho
-- -----------------------------------------------------------------------------
create or replace function public.meus_avisos()
returns table (tipo text, id bigint, texto text, contexto text, de text, criado_em timestamptz, lido boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select * from (
    select case when m.turma is null then 'recado' else 'turma' end, m.id, m.texto, m.turma,
      pr.nome, m.criado_em, m.lida_em is not null
    from public.mensagens_do_professor m
    join public.perfis pr on pr.id = m.professor_id
    where m.aluno_id = (select auth.uid())
    union all
    select 'resposta', r.id, r.resposta, r.texto, null, r.respondido_em, r.resposta_lida
    from public.recados r
    where r.aluno_id = (select auth.uid()) and r.resposta is not null
  ) a
  order by 6 desc
  limit 30;
$$;

create or replace function public.marcar_avisos_lidos()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.mensagens_do_professor set lida_em = now()
  where aluno_id = (select auth.uid()) and lida_em is null;
  update public.recados set resposta_lida = true
  where aluno_id = (select auth.uid()) and resposta is not null and not resposta_lida;
end;
$$;

revoke all on function privado.texto_do_recado_do_professor(text), privado.mensagem_do_professor_registrada() from public;
revoke all on function public.mandar_recado_ao_aluno(uuid, text), public.mandar_aviso_a_turma(bigint, text),
  public.destinos_dos_recados(), public.recados_enviados_pelo_professor(),
  public.meus_avisos(), public.marcar_avisos_lidos() from public, anon;
grant execute on function public.mandar_recado_ao_aluno(uuid, text), public.mandar_aviso_a_turma(bigint, text),
  public.destinos_dos_recados(), public.recados_enviados_pelo_professor(),
  public.meus_avisos(), public.marcar_avisos_lidos() to authenticated;
