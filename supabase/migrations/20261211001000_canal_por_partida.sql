-- =============================================================================
-- Partidas ao vivo: um canal do Realtime para cada partida
-- -----------------------------------------------------------------------------
-- Antes, o saguão e todas as partidas dividiam o canal "jogos". Cada "foto" do
-- futebol chegava a todos que estavam na tela de jogos, o que multiplicava as
-- mensagens e passava do limite do plano do Supabase.
--
-- Agora o canal "jogos" leva só os desafios, e cada partida usa um canal
-- próprio, "partida:<código>", em que o código é um UUID v4 sorteado no
-- navegador de quem cria o desafio. Só quem está logado ouve e fala, e só em
-- tópicos nesse formato. Nada é gravado no banco.
-- =============================================================================

create policy "partidas: logados ouvem" on realtime.messages
  for select to authenticated
  using ((select realtime.topic()) ~ '^partida:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');

create policy "partidas: logados falam" on realtime.messages
  for insert to authenticated
  with check ((select realtime.topic()) ~ '^partida:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');
