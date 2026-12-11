-- =============================================================================
-- Recados ao professor (COPED da escola virtual)
-- -----------------------------------------------------------------------------
-- * O aluno aprovado escreve um recado curto ao professor, com assunto. Só o
--   próprio aluno e o professor leem o recado (RLS). Nenhum colega vê.
-- * Limite de 5 recados a cada 24 horas por aluno, conferido aqui no banco.
-- * O professor responde; o aluno vê a resposta e a marca como lida.
-- * Horário de atendimento do professor, editado por ele e lido pelos alunos.
-- * Escrita só por funções; a tabela não aceita insert/update direto.
-- =============================================================================

create table public.recados (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references public.perfis (id) on delete cascade,
  assunto text not null check (assunto in ('aula', 'exercicio', 'prova', 'outro')),
  texto text not null check (char_length(texto) between 1 and 300),
  criado_em timestamptz not null default now(),
  resposta text check (resposta is null or char_length(resposta) between 1 and 600),
  respondido_em timestamptz,
  resposta_lida boolean not null default false
);

create index recados_aluno_idx on public.recados (aluno_id, criado_em desc);

comment on table public.recados is 'Recados dos alunos ao professor, feitos na COPED da escola virtual.';

alter table public.recados enable row level security;
revoke all on public.recados from anon, authenticated;
grant select on public.recados to authenticated;
create policy "recado: aluno lê os seus, professor lê todos" on public.recados
  for select to authenticated
  using (aluno_id = (select auth.uid()) or (select privado.eh_professor()));

create table public.atendimento_professor (
  id boolean primary key default true check (id),
  texto text not null default '' check (char_length(texto) <= 200),
  atualizado_em timestamptz not null default now()
);

comment on table public.atendimento_professor is 'Horário de atendimento do professor (uma linha só).';

alter table public.atendimento_professor enable row level security;
revoke all on public.atendimento_professor from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Aluno: enviar recado e marcar respostas como lidas
-- -----------------------------------------------------------------------------
create or replace function public.enviar_recado(p_assunto text, p_texto text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aluno uuid := (select auth.uid());
  v_texto text := btrim(coalesce(p_texto, ''));
  v_id bigint;
begin
  if v_aluno is null then
    raise exception 'Entre na sua conta para continuar.' using errcode = '42501';
  end if;
  if privado.eh_professor() then
    raise exception 'Recado é para os alunos mandarem ao professor.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.matriculas where aluno_id = v_aluno and status = 'aprovado') then
    raise exception 'Você ainda não foi aprovado em uma turma.' using errcode = '42501';
  end if;
  if p_assunto is null or p_assunto not in ('aula', 'exercicio', 'prova', 'outro') then
    raise exception 'Escolha o assunto do recado.' using errcode = '22023';
  end if;
  if char_length(v_texto) = 0 then
    raise exception 'Escreva o recado antes de enviar.' using errcode = '22023';
  end if;
  if char_length(v_texto) > 300 then
    raise exception 'O recado pode ter no máximo 300 letras.' using errcode = '22023';
  end if;
  if (select count(*) from public.recados
      where aluno_id = v_aluno and criado_em > now() - interval '24 hours') >= 5 then
    raise exception 'Você já mandou 5 recados hoje. Tente de novo amanhã.' using errcode = '54000';
  end if;
  insert into public.recados (aluno_id, assunto, texto) values (v_aluno, p_assunto, v_texto)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.marcar_respostas_lidas()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.recados set resposta_lida = true
  where aluno_id = (select auth.uid()) and resposta is not null and not resposta_lida;
$$;

-- -----------------------------------------------------------------------------
-- Professor: ler e responder
-- -----------------------------------------------------------------------------
create or replace function public.recados_do_professor()
returns table (
  id bigint, aluno_id uuid, nome text, apelido text, turmas text,
  assunto text, texto text, criado_em timestamptz, resposta text, respondido_em timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_professor();
  return query
    select r.id, r.aluno_id, p.nome, p.apelido,
      (select string_agg(distinct t.nome, ', ' order by t.nome)
         from public.matriculas m
         join public.turma_disciplinas td on td.id = m.turma_disciplina_id
         join public.turmas t on t.id = td.turma_id
        where m.aluno_id = r.aluno_id and m.status = 'aprovado'),
      r.assunto, r.texto, r.criado_em, r.resposta, r.respondido_em
    from public.recados r
    join public.perfis p on p.id = r.aluno_id
    order by (r.resposta is null) desc, r.criado_em desc;
end;
$$;

create or replace function public.responder_recado(p_id bigint, p_resposta text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_resposta text := btrim(coalesce(p_resposta, ''));
begin
  perform privado.exigir_professor();
  if char_length(v_resposta) = 0 or char_length(v_resposta) > 600 then
    raise exception 'A resposta precisa ter de 1 a 600 letras.' using errcode = '22023';
  end if;
  update public.recados
     set resposta = v_resposta, respondido_em = now(), resposta_lida = false
   where id = p_id;
  if not found then
    raise exception 'Recado não encontrado.' using errcode = 'P0002';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Horário de atendimento
-- -----------------------------------------------------------------------------
create or replace function public.horario_de_atendimento()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select texto from public.atendimento_professor where id), '')
  where (select auth.uid()) is not null;
$$;

create or replace function public.salvar_horario_de_atendimento(p_texto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_texto text := btrim(coalesce(p_texto, ''));
begin
  perform privado.exigir_professor();
  if char_length(v_texto) > 200 then
    raise exception 'O horário pode ter no máximo 200 letras.' using errcode = '22023';
  end if;
  insert into public.atendimento_professor (id, texto, atualizado_em) values (true, v_texto, now())
  on conflict (id) do update set texto = excluded.texto, atualizado_em = now();
end;
$$;

revoke all on function public.enviar_recado(text, text), public.marcar_respostas_lidas(),
  public.recados_do_professor(), public.responder_recado(bigint, text),
  public.horario_de_atendimento(), public.salvar_horario_de_atendimento(text) from public, anon;
grant execute on function public.enviar_recado(text, text), public.marcar_respostas_lidas(),
  public.recados_do_professor(), public.responder_recado(bigint, text),
  public.horario_de_atendimento(), public.salvar_horario_de_atendimento(text) to authenticated;
