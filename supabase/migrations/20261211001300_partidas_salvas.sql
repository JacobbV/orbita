-- =============================================================================
-- Partidas salvas dos jogos ("salvar e jogar depois")
-- -----------------------------------------------------------------------------
-- * Guarda o ponto em que o aluno parou em um jogo, para continuar depois em
--   qualquer aparelho. Uma partida por aluno, jogo, nível e fase extra.
-- * Só o próprio aluno lê, grava e apaga a sua partida. Professor e Modo Ninja
--   guardam só no navegador.
-- * O estado é o do próprio jogo (posição do xadrez, letras da forca etc.),
--   sem nenhum dado pessoal, com tamanho limitado.
-- * Partida parada há mais de 30 dias deixa de aparecer e é apagada na próxima
--   gravação de qualquer aluno.
-- * Não muda pontuação nem ranking: a pontuação só é registrada no fim.
-- =============================================================================

create table public.partidas_salvas (
  aluno_id uuid not null references public.perfis (id) on delete cascade,
  jogo text not null check (jogo in ('xadrez', 'forca', 'caca-palavras', 'memoria', 'castelo', 'caca-bugs')),
  nivel text not null check (nivel in ('facil', 'medio', 'dificil')),
  fase text not null default '' check (fase in ('', 'gelo', 'selva')),
  estado jsonb not null check (jsonb_typeof(estado) = 'object' and pg_column_size(estado) <= 32768),
  atualizado_em timestamptz not null default now(),
  primary key (aluno_id, jogo, nivel, fase),
  check (fase = '' or (jogo = 'caca-bugs' and nivel = 'dificil'))
);

create index partidas_salvas_atualizado_em on public.partidas_salvas (atualizado_em);

comment on table public.partidas_salvas is
  'Partida em andamento de cada aluno por jogo e nível, para continuar depois. Some no fim da partida ou após 30 dias.';

alter table public.partidas_salvas enable row level security;
revoke all on public.partidas_salvas from anon, authenticated;
grant select, delete on public.partidas_salvas to authenticated;

create policy "partidas: aluno lê as próprias partidas dos últimos 30 dias"
  on public.partidas_salvas for select to authenticated
  using (aluno_id = (select auth.uid()) and atualizado_em > now() - interval '30 days');

create policy "partidas: aluno apaga as próprias partidas"
  on public.partidas_salvas for delete to authenticated
  using (aluno_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Gravar a partida: só aluno, valida jogo e nível, e limpa as partidas vencidas
-- -----------------------------------------------------------------------------
create or replace function public.salvar_partida(p_jogo text, p_nivel text, p_fase text, p_estado jsonb)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
  v_quando timestamptz := now();
begin
  if v_id is null then
    raise exception 'Entre na sua conta para salvar a partida.' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.perfis where id = v_id and papel = 'aluno') then
    raise exception 'Só alunos salvam partidas no banco.' using errcode = 'insufficient_privilege';
  end if;
  if p_jogo is null or p_jogo not in ('xadrez', 'forca', 'caca-palavras', 'memoria', 'castelo', 'caca-bugs') then
    raise exception 'Este jogo não salva partidas.' using errcode = 'invalid_parameter_value';
  end if;
  if p_nivel is null or p_nivel not in ('facil', 'medio', 'dificil') then
    raise exception 'Nível desconhecido.' using errcode = 'invalid_parameter_value';
  end if;
  if coalesce(p_fase, '') not in ('', 'gelo', 'selva')
     or (coalesce(p_fase, '') <> '' and (p_jogo <> 'caca-bugs' or p_nivel <> 'dificil')) then
    raise exception 'Fase desconhecida.' using errcode = 'invalid_parameter_value';
  end if;
  if p_estado is null or jsonb_typeof(p_estado) <> 'object' or pg_column_size(p_estado) > 32768 then
    raise exception 'Partida grande demais para salvar.' using errcode = 'invalid_parameter_value';
  end if;

  delete from public.partidas_salvas where atualizado_em < now() - interval '30 days';

  insert into public.partidas_salvas as p (aluno_id, jogo, nivel, fase, estado, atualizado_em)
  values (v_id, p_jogo, p_nivel, coalesce(p_fase, ''), p_estado, v_quando)
  on conflict (aluno_id, jogo, nivel, fase) do update
    set estado = excluded.estado,
        atualizado_em = excluded.atualizado_em;

  return v_quando;
end;
$$;

revoke all on function public.salvar_partida(text, text, text, jsonb) from public, anon;
grant execute on function public.salvar_partida(text, text, text, jsonb) to authenticated;
