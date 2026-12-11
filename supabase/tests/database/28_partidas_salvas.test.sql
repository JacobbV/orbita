-- Testes das partidas salvas dos jogos. Nomes inventados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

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

create function pg_temp.entrar(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.entrar(text) to authenticated;

create function pg_temp.aluno(p_id uuid, p_nome text, p_email text) returns void language plpgsql as $$
begin
  perform pg_temp.criar_conta(p_id, p_email,
    jsonb_build_object('nome', p_nome, 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
      'quem_e_voce', p_nome || ', 1º INFO M, manhã'));
  update public.matriculas set status = 'aprovado' where aluno_id = p_id;
end;
$$;

select pg_temp.criar_conta('fd000000-0000-0000-0000-00000000000f', 'docente.partida@academico.ifpb.edu.br', '{"nome": "Prof. Fictício Partidas"}');
update public.perfis set papel = 'professor' where id = 'fd000000-0000-0000-0000-00000000000f';
select pg_temp.aluno('fd000000-0000-0000-0000-0000000000a1', 'Vega Partida', 'vega.partida@academico.ifpb.edu.br');
select pg_temp.aluno('fd000000-0000-0000-0000-0000000000a2', 'Rigel Partida', 'rigel.partida@academico.ifpb.edu.br');

-- a1 salva e continua
select pg_temp.entrar('fd000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select lives_ok($$ select public.salvar_partida('forca', 'facil', '', '{"indice": 1}') $$, 'aluno salva a partida');
select lives_ok($$ select public.salvar_partida('forca', 'facil', '', '{"indice": 2}') $$, 'salvar de novo substitui');
select is((select estado->>'indice' from public.partidas_salvas where jogo = 'forca'), '2', 'fica só a última');
select is((select count(*)::int from public.partidas_salvas), 1, 'uma partida por jogo e nível');
select lives_ok($$ select public.salvar_partida('caca-bugs', 'dificil', 'gelo', '{"tela": 3}') $$, 'fase extra do caça-bugs salva à parte');
select throws_ok($$ select public.salvar_partida('forca', 'facil', 'gelo', '{}') $$, '22023', null, 'fase extra só no caça-bugs difícil');
select throws_ok($$ select public.salvar_partida('futebol', 'facil', '', '{}') $$, '22023', null, 'futebol não salva partida');
select throws_ok($$ select public.salvar_partida('forca', 'facil', '', '[1, 2]') $$, '22023', null, 'estado precisa ser um objeto');
select throws_ok($$ select public.salvar_partida('forca', 'facil', '', jsonb_build_object('x', (select string_agg(md5(i::text), '') from generate_series(1, 2000) i))) $$,
  '22023', null, 'estado grande demais é recusado');
select throws_ok($$ insert into public.partidas_salvas (aluno_id, jogo, nivel, estado) values ('fd000000-0000-0000-0000-0000000000a1', 'forca', 'medio', '{}') $$,
  '42501', null, 'aluno não grava direto na tabela');
reset role;

-- a2 não vê nem apaga a partida de a1
select pg_temp.entrar('fd000000-0000-0000-0000-0000000000a2');
set local role authenticated;
select is((select count(*)::int from public.partidas_salvas), 0, 'aluno não vê a partida de outro');
delete from public.partidas_salvas where aluno_id = 'fd000000-0000-0000-0000-0000000000a1';
reset role;
select is((select count(*)::int from public.partidas_salvas where aluno_id = 'fd000000-0000-0000-0000-0000000000a1'), 2, 'e não apaga a de outro');

-- a1 apaga a própria (fim da partida)
select pg_temp.entrar('fd000000-0000-0000-0000-0000000000a1');
set local role authenticated;
delete from public.partidas_salvas where jogo = 'forca';
select is((select count(*)::int from public.partidas_salvas), 1, 'aluno apaga a própria partida');
reset role;

-- partida vencida (mais de 30 dias) some e é limpa na próxima gravação
update public.partidas_salvas set atualizado_em = now() - interval '31 days' where aluno_id = 'fd000000-0000-0000-0000-0000000000a1';
select pg_temp.entrar('fd000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select is((select count(*)::int from public.partidas_salvas), 0, 'partida de mais de 30 dias não aparece');
reset role;
select pg_temp.entrar('fd000000-0000-0000-0000-0000000000a2');
set local role authenticated;
select public.salvar_partida('memoria', 'medio', '', '{"erros": 1}');
reset role;
select is((select count(*)::int from public.partidas_salvas where aluno_id = 'fd000000-0000-0000-0000-0000000000a1'), 0, 'partida vencida é apagada');

-- professor salva só no navegador
select pg_temp.entrar('fd000000-0000-0000-0000-00000000000f');
set local role authenticated;
select throws_ok($$ select public.salvar_partida('xadrez', 'facil', '', '{}') $$, '42501', null, 'professor não salva partida no banco');
reset role;

select * from finish();
rollback;
