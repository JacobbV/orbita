-- Testes do chat geral da escola virtual. Nomes inventados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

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

grant execute on function pg_temp.oferta(text, text), pg_temp.entrar(text) to anon, authenticated;

select pg_temp.criar_conta('e6000000-0000-0000-0000-00000000000f', 'docente.chat@academico.ifpb.edu.br');
update public.perfis set papel = 'professor' where id = 'e6000000-0000-0000-0000-00000000000f';

select pg_temp.criar_conta('e6000000-0000-0000-0000-0000000000a1', 'vega.chat@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Vega Chat', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Vega Chat, 1º INFO M, manhã'));
select pg_temp.criar_conta('e6000000-0000-0000-0000-0000000000a2', 'rigel.chat@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Rigel Chat', 'turma_disciplina_id', pg_temp.oferta('3º INFO V', 'WEB')::text,
    'quem_e_voce', 'Rigel Chat, 3º INFO V, tarde'));
select pg_temp.criar_conta('e6000000-0000-0000-0000-0000000000a3', 'altair.chat@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Altair Chat', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Altair Chat, 1º INFO M, manhã'));
select pg_temp.criar_conta('e6000000-0000-0000-0000-0000000000a4', 'lira.chat@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Lira Chat', 'turma_disciplina_id', pg_temp.oferta('1º INFO V', 'ALG')::text,
    'quem_e_voce', 'Lira Chat, 1º INFO V, tarde'));
update public.matriculas set status = 'aprovado'
where aluno_id in ('e6000000-0000-0000-0000-0000000000a1', 'e6000000-0000-0000-0000-0000000000a2', 'e6000000-0000-0000-0000-0000000000a4');

set local role authenticated;
select pg_temp.entrar('e6000000-0000-0000-0000-0000000000a1');
select lives_ok($$ select public.enviar_mensagem_escola('Oi, pessoal! Bora jogar?') $$, 'aluno aprovado manda mensagem');
select throws_ok($$ select public.enviar_mensagem_escola('de novo') $$, '54000', 'Calma: uma mensagem a cada 3 segundos.', 'uma mensagem a cada 3 segundos');
select throws_ok($$ select public.enviar_mensagem_escola('') $$, '22023', 'Escreva de 1 a 200 caracteres.', 'mensagem vazia é recusada');
select throws_ok($$ select public.enviar_mensagem_escola(repeat('a', 201)) $$, '22023', 'Escreva de 1 a 200 caracteres.', 'mensagem longa é recusada');
select throws_ok($$ select count(*) from public.chat_escola_mensagens $$, '42501', null, 'ninguém lê a tabela direto');

select pg_temp.entrar('e6000000-0000-0000-0000-0000000000a2');
select throws_ok($$ select public.enviar_mensagem_escola('que p0rrrra') $$, '22023', 'Sem palavrões, por favor. A escola é de todos.', 'palavrão disfarçado é recusado');
select throws_ok($$ select public.enviar_mensagem_escola('meu zap 83 99999-1234') $$, '22023', 'Por segurança, não mande telefone, e-mail, links ou @ de redes sociais.', 'telefone é recusado');
select throws_ok($$ select public.enviar_mensagem_escola('me segue @astro_x') $$, '22023', 'Por segurança, não mande telefone, e-mail, links ou @ de redes sociais.', '@ de rede social é recusado');
select is((select count(*)::int from public.chat_escola()), 1, 'aluno de outra turma lê a mensagem');
select ok((select nome is null from public.chat_escola()), 'aluno não vê o nome de quem escreveu');
select lives_ok($$ select public.denunciar_mensagem_escola((select id from public.chat_escola() limit 1)) $$, 'aluno denuncia uma mensagem');
select throws_ok($$ select public.apagar_mensagem_escola((select id from public.chat_escola() limit 1)) $$, '42501', 'Só o professor apaga mensagens.', 'aluno não apaga mensagem');

select pg_temp.entrar('e6000000-0000-0000-0000-0000000000a3');
select is((select count(*)::int from public.chat_escola()), 0, 'aluno pendente não lê o chat');
select throws_ok($$ select public.enviar_mensagem_escola('oi') $$, '42501', 'Você ainda não foi aprovado em uma turma.', 'aluno pendente não fala');

select pg_temp.entrar('e6000000-0000-0000-0000-00000000000f');
select is((select nome from public.chat_escola()), 'Vega Chat', 'professor vê o nome de quem escreveu');
select is((select denuncias from public.chat_escola()), 1, 'professor vê as denúncias');
select lives_ok($$ select public.silenciar_no_chat('e6000000-0000-0000-0000-0000000000a4', 30) $$, 'professor silencia um aluno');
select lives_ok($$ select public.ligar_chat_escola(false) $$, 'professor desliga o chat');

select pg_temp.entrar('e6000000-0000-0000-0000-0000000000a4');
select throws_ok($$ select public.enviar_mensagem_escola('oi') $$, '42501', 'O chat geral está desligado agora.', 'com o chat desligado, aluno não fala');
select is((select silenciado_ate is not null from public.estado_chat_escola()), true, 'aluno sabe que está silenciado');

select * from finish();
rollback;
