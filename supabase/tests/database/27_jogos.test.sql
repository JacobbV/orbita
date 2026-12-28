-- Testes dos jogos rápidos. Nomes inventados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

create function pg_temp.criar_conta(p_id uuid, p_email text, p_meta jsonb default '{}')
returns void language sql as $$
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (p_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          p_email, p_meta, now(), now());
$$;

create function pg_temp.oferta(p_turma text, p_sigla text) returns bigint language sql as $$
  select td.id from public.turma_disciplinas td
  join public.turmas t on t.id = td.turma_id
  join public.disciplinas d on d.id = td.disciplina_id
  where t.nome = p_turma and d.sigla = p_sigla;
$$;

create function pg_temp.turma(p_turma text) returns bigint language sql as $$
  select id from public.turmas where nome = p_turma;
$$;

create function pg_temp.entrar(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.entrar(text) to authenticated;

create function pg_temp.aluno(p_id uuid, p_nome text, p_email text, p_turma text) returns void language plpgsql as $$
begin
  perform pg_temp.criar_conta(p_id, p_email,
    jsonb_build_object('nome', p_nome, 'turma_disciplina_id', pg_temp.oferta(p_turma, case when p_turma like '3%' then 'WEB' else 'ALG' end)::text,
      'quem_e_voce', p_nome || ', ' || p_turma || ', manhã'));
  update public.matriculas set status = 'aprovado' where aluno_id = p_id;
end;
$$;


select pg_temp.criar_conta('fc000000-0000-0000-0000-00000000000f', 'docente.jogo@academico.ifpb.edu.br', '{"nome": "Prof. Fictício Jogos"}');
update public.perfis set papel = 'professor' where id = 'fc000000-0000-0000-0000-00000000000f';
select pg_temp.aluno('fc000000-0000-0000-0000-0000000000a1', 'Lyra Jogo', 'lyra.jogo@academico.ifpb.edu.br', '1º INFO M');
select pg_temp.aluno('fc000000-0000-0000-0000-0000000000a2', 'Draco Jogo', 'draco.jogo@academico.ifpb.edu.br', '1º INFO M');
select pg_temp.aluno('fc000000-0000-0000-0000-0000000000b1', 'Altair Jogo', 'altair.jogo@academico.ifpb.edu.br', '3º INFO M');
update public.perfis set apelido = 'Cometa Curioso' where id = 'fc000000-0000-0000-0000-0000000000a1';
update public.perfis set apelido = 'Estrela Veloz' where id = 'fc000000-0000-0000-0000-0000000000a2';
update public.perfis set apelido = 'Quasar Calmo' where id = 'fc000000-0000-0000-0000-0000000000b1';
-- a1 e b1 entram no ranking; a2 não
insert into public.ranking_participantes (aluno_id) values
  ('fc000000-0000-0000-0000-0000000000a1'), ('fc000000-0000-0000-0000-0000000000b1');

-- a1 joga: guarda só a melhor
select pg_temp.entrar('fc000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select is((select melhor from public.registrar_pontuacao_jogo('memoria', 'facil', 500)), 500, 'primeira partida guarda a pontuação');
select ok((select recorde from public.registrar_pontuacao_jogo('memoria', 'facil', 300)) = false, 'pontuação menor não é recorde');
select is((select melhor from public.registrar_pontuacao_jogo('memoria', 'facil', 700)), 700, 'pontuação maior vira a melhor');
select is((select partidas from public.minhas_pontuacoes_jogos() where jogo = 'memoria'), 3, 'conta as partidas');
select is((select melhor from public.registrar_pontuacao_jogo('impostor', 'medio', 900)), 900, 'impostor na nave guarda a pontuação');
select is((select melhor from public.registrar_pontuacao_jogo('castelo', 'facil', 1500)), 1500, 'castelo do código guarda a pontuação');
select is((select melhor from public.registrar_pontuacao_jogo('corrida', 'dificil', 1240)), 1240, 'corrida orbital guarda a pontuação');
select lives_ok($$ select * from public.ranking_do_jogo(pg_temp.turma('1º INFO M'), 'corrida', 'dificil') $$, 'corrida orbital tem ranking');
select throws_ok($$ select * from public.registrar_pontuacao_jogo('damas', 'facil', 10) $$, '22023', null, 'jogo desconhecido');
select throws_ok($$ select * from public.registrar_pontuacao_jogo('forca', 'facil', 99999) $$, '22023', null, 'pontuação acima do limite');
select throws_ok($$ insert into public.pontuacoes_jogos (aluno_id, jogo, nivel, pontos) values ('fc000000-0000-0000-0000-0000000000a1', 'forca', 'facil', 1) $$, '42501', null, 'aluno não grava direto na tabela');
reset role;

-- b1 (outra turma) e a2 (fora do ranking) jogam
select pg_temp.entrar('fc000000-0000-0000-0000-0000000000b1');
set local role authenticated;
select * from public.registrar_pontuacao_jogo('memoria', 'facil', 900);
reset role;
select pg_temp.entrar('fc000000-0000-0000-0000-0000000000a2');
set local role authenticated;
select * from public.registrar_pontuacao_jogo('memoria', 'facil', 800);
select is((select count(*)::int from public.pontuacoes_jogos), 1, 'aluno só lê as próprias pontuações');
select is((select count(*)::int from public.ranking_do_jogo(pg_temp.turma('1º INFO M'), 'memoria', 'facil')), 1,
  'ranking da turma tem só quem entrou (a1); a2 não entrou e b1 é de outra turma');
select is((select apelido from public.ranking_do_jogo(pg_temp.turma('1º INFO M'), 'memoria', 'facil')), 'Cometa Curioso', 'e aparece pelo apelido');
select throws_ok($$ select * from public.ranking_do_jogo(pg_temp.turma('3º INFO M'), 'memoria', 'facil') $$, '42501', null, 'não vê o ranking de outra turma');
reset role;

-- professor não salva, mas lê tudo
select pg_temp.entrar('fc000000-0000-0000-0000-00000000000f');
set local role authenticated;
select throws_ok($$ select * from public.registrar_pontuacao_jogo('memoria', 'facil', 10) $$, '42501', null, 'professor não salva pontuação');
select is((select count(*)::int from public.pontuacoes_jogos), 6, 'professor lê todas as pontuações');
reset role;

select * from finish();
rollback;
