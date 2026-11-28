-- =============================================================================
-- Jogos da escola virtual (memória, forca, caça-palavras, caça-bugs)
-- -----------------------------------------------------------------------------
-- * Guarda só a MELHOR pontuação de cada aluno em cada jogo e nível, mais a
--   contagem de partidas. Jogo não dá XP nem nota.
-- * Só aluno registra pontuação (professor e Modo Ninja jogam sem salvar).
-- * O ranking de cada jogo segue a regra do ranking da turma: só aparece quem
--   entrou no ranking por vontade própria, só pelo apelido, e só na própria
--   turma. Nunca nome, e-mail ou turno.
-- =============================================================================

create table public.pontuacoes_jogos (
  aluno_id uuid not null references public.perfis (id) on delete cascade,
  jogo text not null check (jogo in ('memoria', 'forca', 'caca-palavras', 'caca-bugs', 'xadrez', 'futebol')),
  nivel text not null check (nivel in ('facil', 'medio', 'dificil')),
  pontos integer not null check (pontos between 0 and 10000),
  partidas integer not null default 1 check (partidas >= 1),
  atualizado_em timestamptz not null default now(),
  primary key (aluno_id, jogo, nivel)
);

comment on table public.pontuacoes_jogos is
  'Melhor pontuação de cada aluno por jogo e nível. Sem XP, sem nota.';

alter table public.pontuacoes_jogos enable row level security;
revoke all on public.pontuacoes_jogos from anon, authenticated;
grant select on public.pontuacoes_jogos to authenticated;

create policy "jogos: aluno lê as próprias pontuações, professor lê todas"
  on public.pontuacoes_jogos for select to authenticated
  using (aluno_id = (select auth.uid()) or (select privado.eh_professor()));

-- -----------------------------------------------------------------------------
-- Registrar o resultado de uma partida: mantém a melhor pontuação
-- -----------------------------------------------------------------------------
create or replace function public.registrar_pontuacao_jogo(p_jogo text, p_nivel text, p_pontos integer)
returns table (melhor integer, recorde boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
  v_antes integer;
  v_depois integer;
begin
  if v_id is null then
    raise exception 'Entre na sua conta para salvar sua pontuação.' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.perfis where id = v_id and papel = 'aluno') then
    raise exception 'Só alunos salvam pontuação nos jogos.' using errcode = 'insufficient_privilege';
  end if;
  if p_jogo is null or p_jogo not in ('memoria', 'forca', 'caca-palavras', 'caca-bugs', 'xadrez', 'futebol') then
    raise exception 'Jogo desconhecido.' using errcode = 'invalid_parameter_value';
  end if;
  if p_nivel is null or p_nivel not in ('facil', 'medio', 'dificil') then
    raise exception 'Nível desconhecido.' using errcode = 'invalid_parameter_value';
  end if;
  if p_pontos is null or p_pontos < 0 or p_pontos > 10000 then
    raise exception 'Pontuação fora do limite.' using errcode = 'invalid_parameter_value';
  end if;

  select pontos into v_antes from public.pontuacoes_jogos
    where aluno_id = v_id and jogo = p_jogo and nivel = p_nivel;

  insert into public.pontuacoes_jogos as j (aluno_id, jogo, nivel, pontos)
  values (v_id, p_jogo, p_nivel, p_pontos)
  on conflict (aluno_id, jogo, nivel) do update
    set pontos = greatest(j.pontos, excluded.pontos),
        partidas = j.partidas + 1,
        atualizado_em = now()
  returning j.pontos into v_depois;

  return query select v_depois, (v_antes is null or v_depois > v_antes);
end;
$$;

revoke all on function public.registrar_pontuacao_jogo(text, text, integer) from public, anon;
grant execute on function public.registrar_pontuacao_jogo(text, text, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- Minhas melhores pontuações
-- -----------------------------------------------------------------------------
create or replace function public.minhas_pontuacoes_jogos()
returns table (jogo text, nivel text, pontos integer, partidas integer)
language sql
stable
security definer
set search_path = ''
as $$
  select j.jogo, j.nivel, j.pontos, j.partidas
  from public.pontuacoes_jogos j
  where j.aluno_id = (select auth.uid())
  order by j.jogo, j.nivel;
$$;

revoke all on function public.minhas_pontuacoes_jogos() from public, anon;
grant execute on function public.minhas_pontuacoes_jogos() to authenticated;

-- -----------------------------------------------------------------------------
-- Ranking de um jogo e nível: top 10 da turma + a própria linha
-- -----------------------------------------------------------------------------
create or replace function public.ranking_do_jogo(p_turma_id bigint, p_jogo text, p_nivel text)
returns table (posicao integer, apelido text, escolhas jsonb, pontos integer, eh_voce boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
begin
  if v_id is null then
    raise exception 'Entre na sua conta para ver o ranking.' using errcode = 'insufficient_privilege';
  end if;
  if p_jogo is null or p_jogo not in ('memoria', 'forca', 'caca-palavras', 'caca-bugs', 'xadrez', 'futebol')
     or p_nivel is null or p_nivel not in ('facil', 'medio', 'dificil') then
    raise exception 'Escolha um jogo e um nível.' using errcode = 'invalid_parameter_value';
  end if;
  if not ((select privado.eh_professor()) or privado.aluno_da_turma(v_id, p_turma_id)) then
    raise exception 'Você só vê o ranking da sua turma.' using errcode = 'insufficient_privilege';
  end if;
  return query
    with linhas as (
      select p.id, p.apelido, j.pontos,
        (rank() over (order by j.pontos desc))::integer as posicao,
        (row_number() over (order by j.pontos desc, p.apelido))::integer as ordem
      from public.ranking_participantes r
      join public.perfis p on p.id = r.aluno_id
      join public.pontuacoes_jogos j on j.aluno_id = p.id and j.jogo = p_jogo and j.nivel = p_nivel
      where p.papel = 'aluno'
        and p.apelido is not null
        and privado.aluno_da_turma(p.id, p_turma_id)
    )
    select l.posicao, l.apelido, a.escolhas, l.pontos, l.id = v_id
    from linhas l
    left join public.avatares a on a.perfil_id = l.id
    where l.ordem <= 10 or l.id = v_id
    order by l.ordem;
end;
$$;

revoke all on function public.ranking_do_jogo(bigint, text, text) from public, anon;
grant execute on function public.ranking_do_jogo(bigint, text, text) to authenticated;
