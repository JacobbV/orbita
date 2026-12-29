-- Esquadrão Órbita: libera o jogo de naves na tabela, no registro de pontos e no ranking.
-- A lista já inclui a Corrida Orbital (20261228000100), para as duas migrations conviverem.

alter table public.pontuacoes_jogos drop constraint if exists pontuacoes_jogos_jogo_check;
alter table public.pontuacoes_jogos
  add constraint pontuacoes_jogos_jogo_check
  check (jogo in ('memoria', 'forca', 'caca-palavras', 'caca-bugs', 'xadrez', 'futebol', 'impostor', 'castelo', 'corrida', 'nave'));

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
  if p_jogo is null or p_jogo not in ('memoria', 'forca', 'caca-palavras', 'caca-bugs', 'xadrez', 'futebol', 'impostor', 'castelo', 'corrida', 'nave') then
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
  if p_jogo is null or p_jogo not in ('memoria', 'forca', 'caca-palavras', 'caca-bugs', 'xadrez', 'futebol', 'impostor', 'castelo', 'corrida', 'nave')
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
