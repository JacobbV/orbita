-- =============================================================================
-- Partidas ao vivo entre alunos: canal privado "jogos" do Realtime
-- -----------------------------------------------------------------------------
-- O xadrez e o futebol ao vivo passam a usar um canal só, "jogos". Só quem
-- está logado ouve e fala nele. Nada é gravado no banco; as mensagens levam só
-- apelido, cores do boneco e dados da partida. As políticas do canal antigo
-- "xadrez" saem, porque ninguém mais o usa.
-- =============================================================================

drop policy if exists "xadrez: logados ouvem" on realtime.messages;
drop policy if exists "xadrez: logados falam" on realtime.messages;

create policy "jogos: logados ouvem" on realtime.messages
  for select to authenticated
  using ((select realtime.topic()) = 'jogos');

create policy "jogos: logados falam" on realtime.messages
  for insert to authenticated
  with check ((select realtime.topic()) = 'jogos');
