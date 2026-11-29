-- =============================================================================
-- Xadrez ao vivo entre alunos: canal privado "xadrez" do Realtime
-- -----------------------------------------------------------------------------
-- Dois alunos jogam pelo Broadcast. Só quem está logado ouve e fala no canal.
-- Nada é gravado no banco; as mensagens levam só apelido e lances.
-- =============================================================================

create policy "xadrez: logados ouvem" on realtime.messages
  for select to authenticated
  using ((select realtime.topic()) = 'xadrez');

create policy "xadrez: logados falam" on realtime.messages
  for insert to authenticated
  with check ((select realtime.topic()) = 'xadrez');
