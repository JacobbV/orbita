-- Canais do Realtime das partidas ao vivo. Sem dados de alunos.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

create function pg_temp.no_topico(p_topico text) returns void language sql as $$
  select set_config('realtime.topic', p_topico, true);
$$;
grant execute on function pg_temp.no_topico(text) to authenticated, anon;

create function pg_temp.falar() returns void language sql as $$
  insert into realtime.messages (topic, extension, event, payload, private)
  values (current_setting('realtime.topic', true), 'broadcast', 'oi', '{}'::jsonb, true);
$$;
grant execute on function pg_temp.falar() to authenticated, anon;

select set_config('request.jwt.claims', '{"sub": "fd000000-0000-0000-0000-000000000001", "role": "authenticated"}', true);
set local role authenticated;

select pg_temp.no_topico('partida:3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f');
select lives_ok($$ select pg_temp.falar() $$, 'logado fala no canal de uma partida');
select is((select count(*)::int from realtime.messages where topic = 'partida:3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f'), 1, 'logado ouve o canal da partida');

select pg_temp.no_topico('jogos');
select lives_ok($$ select pg_temp.falar() $$, 'o saguão "jogos" continua aberto aos logados');

select pg_temp.no_topico('partida:qualquer-coisa');
select throws_ok($$ select pg_temp.falar() $$, '42501', null, 'tópico fora do formato é recusado');

select pg_temp.no_topico('partida:3F2A9C1E-7B4D-4E8A-9C2F-1A2B3C4D5E6F');
select throws_ok($$ select pg_temp.falar() $$, '42501', null, 'código em maiúsculas é recusado');

select pg_temp.no_topico('escola:3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f');
select throws_ok($$ select pg_temp.falar() $$, '42501', null, 'outros prefixos não ganham acesso por esta regra');

reset role;
set local role anon;
select pg_temp.no_topico('partida:3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f');
select throws_ok($$ select pg_temp.falar() $$, '42501', null, 'quem não está logado não fala');
reset role;

select * from finish();
rollback;
