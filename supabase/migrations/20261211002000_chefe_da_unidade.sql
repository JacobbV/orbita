-- =============================================================================
-- Chefe da unidade (etapa C1: banco)
-- -----------------------------------------------------------------------------
-- * Cada unidade pode ter um chefe: um nome e um exercício de código (o
--   "desafio do chefe"), escolhido entre os exercícios das aulas da unidade.
-- * O professor liga e desliga o chefe por turma (oferta), como faz com as
--   aulas. Para ligar, a aula do exercício já precisa estar liberada na turma.
-- * O aluno derrota o chefe quando a entrega do exercício acerta todos os
--   testes. A derrota dá 100 XP, que fica "a confirmar" até a reconferência do
--   professor, igual ao XP dos exercícios. Se a reconferência não confere, a
--   derrota e o XP são retirados; se depois conferir, voltam.
-- * Nada aqui vale nota. A medalha e a peça rara vêm nas próximas etapas.
-- =============================================================================

create table public.chefes (
  id bigint generated always as identity primary key,
  unidade_id bigint not null unique references public.unidades (id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 2 and 40),
  -- Some se o exercício for removido; o chefe fica sem desafio até o professor escolher outro.
  exercicio_id bigint references public.exercicios (id) on delete set null,
  atualizado_em timestamptz not null default now()
);

comment on table public.chefes is 'Chefe da unidade: nome e exercício do desafio. Vale para todas as turmas da disciplina.';

create index on public.chefes (exercicio_id);

create table public.chefes_liberados (
  turma_disciplina_id bigint not null references public.turma_disciplinas (id) on delete cascade,
  chefe_id bigint not null references public.chefes (id) on delete cascade,
  liberado_em timestamptz not null default now(),
  liberado_por uuid references public.perfis (id) on delete set null default auth.uid(),
  primary key (turma_disciplina_id, chefe_id)
);

create index on public.chefes_liberados (chefe_id);

create table public.chefes_derrotados (
  chefe_id bigint not null references public.chefes (id) on delete cascade,
  aluno_id uuid not null references public.perfis (id) on delete cascade,
  -- Exercício com que venceu (o professor pode trocar o desafio depois).
  exercicio_id bigint references public.exercicios (id) on delete set null,
  situacao text not null default 'a_confirmar' check (situacao in ('a_confirmar', 'confirmada', 'retirada')),
  xp_evento_id bigint references public.xp_eventos (id) on delete set null,
  derrotado_em timestamptz not null default now(),
  primary key (chefe_id, aluno_id)
);

comment on table public.chefes_derrotados is
  'Quem derrotou cada chefe. "retirada" = a reconferência não conferiu; a linha fica para o XP não ser dado duas vezes.';

create index on public.chefes_derrotados (aluno_id);

-- XP de chefe derrotado.
alter table public.xp_eventos drop constraint xp_eventos_motivo_check;
alter table public.xp_eventos
  add constraint xp_eventos_motivo_check
  check (motivo in ('aula', 'sequencia', 'professor', 'exercicio', 'audio', 'presenca', 'prova', 'chefe'));

-- -----------------------------------------------------------------------------
-- RLS: leitura direta; toda escrita passa pelas funções abaixo.
-- -----------------------------------------------------------------------------
alter table public.chefes enable row level security;
alter table public.chefes_liberados enable row level security;
alter table public.chefes_derrotados enable row level security;

revoke all on public.chefes, public.chefes_liberados, public.chefes_derrotados from anon, authenticated;
grant select on public.chefes, public.chefes_liberados, public.chefes_derrotados to authenticated;

-- Nome do chefe não é segredo: o mapa mostra o chefe com cadeado antes de liberar.
create policy "chefes: quem está logado lê"
  on public.chefes for select to authenticated
  using (true);

create policy "chefes liberados: aluno aprovado lê os da sua turma, professor lê todos"
  on public.chefes_liberados for select to authenticated
  using ((select privado.eh_professor()) or privado.aprovado_na_oferta(turma_disciplina_id));

create policy "chefes derrotados: aluno lê os próprios, professor lê todos"
  on public.chefes_derrotados for select to authenticated
  using (aluno_id = (select auth.uid()) or (select privado.eh_professor()));

-- -----------------------------------------------------------------------------
-- Derrota: acompanha as entregas do exercício do chefe
-- -----------------------------------------------------------------------------
create or replace function privado.sincronizar_chefe(p_chefe_id bigint, p_aluno_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chefe public.chefes%rowtype;
  v_aula bigint;
  v_venceu boolean;
  v_confirmada boolean;
  v_derrota public.chefes_derrotados%rowtype;
  v_xp bigint;
begin
  select * into v_chefe from public.chefes where id = p_chefe_id;
  if v_chefe.id is null or v_chefe.exercicio_id is null then
    return;
  end if;

  -- Só conta com o chefe ligado numa turma em que o aluno está aprovado.
  if not exists (
    select 1
    from public.chefes_liberados cl
    join public.matriculas m on m.turma_disciplina_id = cl.turma_disciplina_id
    where cl.chefe_id = p_chefe_id and m.aluno_id = p_aluno_id and m.status = 'aprovado'
  ) then
    return;
  end if;

  select
    coalesce(bool_or(situacao <> 'nao_confere'), false),
    coalesce(bool_or(situacao = 'confirmada'), false)
  into v_venceu, v_confirmada
  from public.entregas
  where exercicio_id = v_chefe.exercicio_id and aluno_id = p_aluno_id
    and testes_total > 0 and testes_certos = testes_total;

  select * into v_derrota from public.chefes_derrotados where chefe_id = p_chefe_id and aluno_id = p_aluno_id;

  if v_derrota.chefe_id is null then
    if not v_venceu then
      return;
    end if;
    select aula_id into v_aula from public.exercicios where id = v_chefe.exercicio_id;
    insert into public.xp_eventos (aluno_id, quantidade, motivo, descricao, exercicio_id, aula_id, situacao)
    values (p_aluno_id, 100, 'chefe', 'Derrotou ' || v_chefe.nome, v_chefe.exercicio_id, v_aula,
            case when v_confirmada then 'confirmado' else 'a_confirmar' end)
    returning id into v_xp;
    insert into public.chefes_derrotados (chefe_id, aluno_id, exercicio_id, situacao, xp_evento_id)
    values (p_chefe_id, p_aluno_id, v_chefe.exercicio_id,
            case when v_confirmada then 'confirmada' else 'a_confirmar' end, v_xp);
    return;
  end if;

  -- Já tem registro: a derrota segue o estado das entregas do exercício com que venceu.
  if v_derrota.exercicio_id is distinct from v_chefe.exercicio_id and v_derrota.situacao <> 'retirada' then
    return;
  end if;

  update public.chefes_derrotados
  set situacao = case when v_confirmada then 'confirmada' when v_venceu then 'a_confirmar' else 'retirada' end,
      exercicio_id = v_chefe.exercicio_id,
      derrotado_em = case when situacao = 'retirada' and v_venceu then now() else derrotado_em end
  where chefe_id = p_chefe_id and aluno_id = p_aluno_id;

  update public.xp_eventos
  set situacao = case when v_confirmada then 'confirmado' when v_venceu then 'a_confirmar' else 'retirado' end
  where id = v_derrota.xp_evento_id;
end;
$$;

revoke all on function privado.sincronizar_chefe(bigint, uuid) from public;

create or replace function privado.chefe_da_entrega()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chefe bigint;
begin
  for v_chefe in select id from public.chefes where exercicio_id = new.exercicio_id loop
    perform privado.sincronizar_chefe(v_chefe, new.aluno_id);
  end loop;
  return new;
end;
$$;

revoke all on function privado.chefe_da_entrega() from public;

create trigger chefe_da_entrega
  after insert or update of situacao, testes_certos, testes_total on public.entregas
  for each row execute function privado.chefe_da_entrega();

-- -----------------------------------------------------------------------------
-- Painel: criar, editar e remover o chefe da unidade
-- -----------------------------------------------------------------------------
create or replace function public.salvar_chefe(p_unidade_id bigint, p_nome text, p_exercicio_id bigint)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome text := trim(coalesce(p_nome, ''));
  v_chefe public.chefes%rowtype;
  v_id bigint;
begin
  perform privado.exigir_professor();
  if not exists (select 1 from public.unidades where id = p_unidade_id) then
    raise exception 'Unidade não encontrada.' using errcode = 'P0002';
  end if;
  if char_length(v_nome) not between 2 and 40 then
    raise exception 'O nome do chefe precisa ter de 2 a 40 letras.' using errcode = '22023';
  end if;
  if p_exercicio_id is not null and not exists (
    select 1 from public.exercicios e join public.aulas a on a.id = e.aula_id
    where e.id = p_exercicio_id and a.unidade_id = p_unidade_id
  ) then
    raise exception 'Escolha um exercício de uma aula desta unidade.' using errcode = '22023';
  end if;

  select * into v_chefe from public.chefes where unidade_id = p_unidade_id;
  if v_chefe.id is not null
    and v_chefe.exercicio_id is distinct from p_exercicio_id
    and exists (select 1 from public.chefes_liberados where chefe_id = v_chefe.id)
  then
    raise exception 'Desligue o chefe em todas as turmas antes de trocar o desafio.' using errcode = '22023';
  end if;

  insert into public.chefes (unidade_id, nome, exercicio_id)
  values (p_unidade_id, v_nome, p_exercicio_id)
  on conflict (unidade_id) do update
    set nome = excluded.nome, exercicio_id = excluded.exercicio_id, atualizado_em = now()
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.salvar_chefe(bigint, text, bigint) from public, anon;
grant execute on function public.salvar_chefe(bigint, text, bigint) to authenticated;

-- Remover apaga também quem já derrotou; o XP já ganho fica com o aluno.
create or replace function public.remover_chefe(p_unidade_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_professor();
  delete from public.chefes where unidade_id = p_unidade_id;
  if not found then
    raise exception 'Esta unidade não tem chefe.' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.remover_chefe(bigint) from public, anon;
grant execute on function public.remover_chefe(bigint) to authenticated;

-- -----------------------------------------------------------------------------
-- Painel: ligar e desligar o chefe numa turma
-- -----------------------------------------------------------------------------
create or replace function public.liberar_chefe(p_turma_disciplina_id bigint, p_chefe_id bigint, p_liberar boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chefe public.chefes%rowtype;
  v_aluno uuid;
begin
  perform privado.exigir_professor();
  select * into v_chefe from public.chefes where id = p_chefe_id;
  if v_chefe.id is null then
    raise exception 'Chefe não encontrado.' using errcode = 'P0002';
  end if;

  if not coalesce(p_liberar, false) then
    delete from public.chefes_liberados where turma_disciplina_id = p_turma_disciplina_id and chefe_id = p_chefe_id;
    return;
  end if;

  if not exists (
    select 1 from public.unidades u join public.turma_disciplinas td on td.disciplina_id = u.disciplina_id
    where u.id = v_chefe.unidade_id and td.id = p_turma_disciplina_id
  ) then
    raise exception 'Este chefe não é da disciplina desta turma.' using errcode = '22023';
  end if;
  if v_chefe.exercicio_id is null then
    raise exception 'Escolha o exercício do desafio antes de ligar o chefe.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.exercicios e
    join public.liberacoes l on l.aula_id = e.aula_id and l.turma_disciplina_id = p_turma_disciplina_id
    where e.id = v_chefe.exercicio_id
  ) then
    raise exception 'Libere antes a aula do exercício do desafio nesta turma.' using errcode = '22023';
  end if;

  insert into public.chefes_liberados (turma_disciplina_id, chefe_id)
  values (p_turma_disciplina_id, p_chefe_id)
  on conflict do nothing;

  -- Quem já tinha acertado tudo antes de o chefe ser ligado também vence.
  for v_aluno in
    select distinct en.aluno_id
    from public.entregas en
    join public.matriculas m on m.aluno_id = en.aluno_id
    where en.exercicio_id = v_chefe.exercicio_id
      and m.turma_disciplina_id = p_turma_disciplina_id and m.status = 'aprovado'
  loop
    perform privado.sincronizar_chefe(p_chefe_id, v_aluno);
  end loop;
end;
$$;

revoke all on function public.liberar_chefe(bigint, bigint, boolean) from public, anon;
grant execute on function public.liberar_chefe(bigint, bigint, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- Painel: os chefes das unidades da disciplina de uma turma
-- -----------------------------------------------------------------------------
create or replace function public.chefes_do_painel(p_turma_disciplina_id bigint)
returns table (
  unidade_id bigint,
  chefe_id bigint,
  nome text,
  exercicio_id bigint,
  exercicio_titulo text,
  aula_id bigint,
  aula_numero smallint,
  aula_liberada boolean,
  liberado boolean,
  derrotados integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_professor();
  return query
  select
    c.unidade_id, c.id, c.nome, c.exercicio_id, e.titulo, a.id, a.numero,
    exists (select 1 from public.liberacoes l where l.aula_id = a.id and l.turma_disciplina_id = p_turma_disciplina_id),
    exists (select 1 from public.chefes_liberados cl where cl.chefe_id = c.id and cl.turma_disciplina_id = p_turma_disciplina_id),
    (select count(*)::integer
     from public.chefes_derrotados cd
     join public.matriculas m on m.aluno_id = cd.aluno_id
     where cd.chefe_id = c.id and cd.situacao <> 'retirada'
       and m.turma_disciplina_id = p_turma_disciplina_id and m.status = 'aprovado')
  from public.chefes c
  join public.unidades u on u.id = c.unidade_id
  join public.turma_disciplinas td on td.disciplina_id = u.disciplina_id and td.id = p_turma_disciplina_id
  left join public.exercicios e on e.id = c.exercicio_id
  left join public.aulas a on a.id = e.aula_id
  order by u.numero;
end;
$$;

revoke all on function public.chefes_do_painel(bigint) from public, anon;
grant execute on function public.chefes_do_painel(bigint) to authenticated;
