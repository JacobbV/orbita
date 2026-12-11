-- Testes dos recados ao professor (COPED). Nomes inventados.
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

create function pg_temp.entrar(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

grant execute on function pg_temp.oferta(text, text), pg_temp.entrar(text) to anon, authenticated;

select pg_temp.criar_conta('e5000000-0000-0000-0000-00000000000f', 'docente.recado@academico.ifpb.edu.br');
update public.perfis set papel = 'professor' where id = 'e5000000-0000-0000-0000-00000000000f';

select pg_temp.criar_conta('e5000000-0000-0000-0000-0000000000a1', 'vega.recado@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Vega Recado', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Vega Recado, 1º INFO M, manhã'));
select pg_temp.criar_conta('e5000000-0000-0000-0000-0000000000a2', 'altair.recado@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Altair Recado', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Altair Recado, 1º INFO M, manhã'));
select pg_temp.criar_conta('e5000000-0000-0000-0000-0000000000a3', 'nova.recado@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Nova Recado', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Nova Recado, 1º INFO M, manhã'));
update public.matriculas set status = 'aprovado'
where aluno_id in ('e5000000-0000-0000-0000-0000000000a1', 'e5000000-0000-0000-0000-0000000000a2');

set local role authenticated;

-- Aluno aprovado
select pg_temp.entrar('e5000000-0000-0000-0000-0000000000a1');
select lives_ok($$ select public.enviar_recado('aula', '  Não entendi o laço da aula 3.  ') $$, 'aluno aprovado manda recado');
select is((select texto from public.recados), 'Não entendi o laço da aula 3.', 'o texto chega sem espaços nas pontas');
select throws_ok($$ select public.enviar_recado('fofoca', 'oi') $$, '22023', 'Escolha o assunto do recado.', 'assunto fora da lista é recusado');
select throws_ok($$ select public.enviar_recado('outro', '   ') $$, '22023', 'Escreva o recado antes de enviar.', 'recado vazio é recusado');
select throws_ok(format('select public.enviar_recado(%L, %L)', 'outro', repeat('a', 301)), '22023', 'O recado pode ter no máximo 300 letras.', 'recado longo é recusado');
select public.enviar_recado('outro', 'dois');
select public.enviar_recado('outro', 'três');
select public.enviar_recado('outro', 'quatro');
select public.enviar_recado('outro', 'cinco');
select throws_ok($$ select public.enviar_recado('outro', 'seis') $$, '54000', 'Você já mandou 5 recados hoje. Tente de novo amanhã.', 'sexto recado do dia é recusado');
select throws_ok($$ insert into public.recados (aluno_id, assunto, texto) values ((select auth.uid()), 'aula', 'direto') $$, '42501', null, 'não dá para gravar direto na tabela');
select throws_ok($$ select * from public.recados_do_professor() $$, '42501', 'Só o professor pode fazer isso.', 'aluno não lê a lista do professor');

-- Colega
select pg_temp.entrar('e5000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.recados), 0, 'colega não lê os recados dos outros');

-- Aluno ainda não aprovado
select pg_temp.entrar('e5000000-0000-0000-0000-0000000000a3');
select throws_ok($$ select public.enviar_recado('aula', 'oi') $$, '42501', 'Você ainda não foi aprovado em uma turma.', 'aluno sem aprovação não manda recado');

-- Professor
select pg_temp.entrar('e5000000-0000-0000-0000-00000000000f');
select is((select count(*)::int from public.recados_do_professor()), 5, 'professor vê todos os recados');
select is((select turmas from public.recados_do_professor() limit 1), '1º INFO M', 'com a turma do aluno');
select lives_ok(format('select public.responder_recado(%s, %L)',
  (select id from public.recados where texto like 'Não entendi%'), 'Veja o exemplo 2 da apostila.'), 'professor responde');
select lives_ok($$ select public.salvar_horario_de_atendimento('Terças, 14h às 15h, na COPED.') $$, 'professor salva o horário');
select throws_ok($$ select public.enviar_recado('aula', 'oi') $$, '42501', 'Recado é para os alunos mandarem ao professor.', 'professor não manda recado');

-- Aluno vê a resposta e o horário
select pg_temp.entrar('e5000000-0000-0000-0000-0000000000a1');
select public.marcar_respostas_lidas();
select is((select count(*)::int from public.recados where resposta is not null and resposta_lida), 1, 'aluno vê a resposta e marca como lida');
select is(public.horario_de_atendimento(), 'Terças, 14h às 15h, na COPED.', 'aluno lê o horário de atendimento');

select * from finish();
rollback;
