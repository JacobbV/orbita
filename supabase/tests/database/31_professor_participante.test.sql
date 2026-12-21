-- Professor participante: canal só do professor e id do professor. Nomes inventados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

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

create function pg_temp.no_topico(p_topico text) returns void language sql as $$
  select set_config('realtime.topic', p_topico, true);
$$;

create function pg_temp.falar() returns void language sql as $$
  insert into realtime.messages (topic, extension, event, payload, private)
  values (current_setting('realtime.topic', true), 'broadcast', 'pos', '{}'::jsonb, true);
$$;

grant execute on function pg_temp.oferta(text, text), pg_temp.entrar(text), pg_temp.no_topico(text), pg_temp.falar() to anon, authenticated;

select pg_temp.criar_conta('e7000000-0000-0000-0000-00000000000f', 'docente.part@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Prof. Fictício'));
update public.perfis set papel = 'professor' where id = 'e7000000-0000-0000-0000-00000000000f';

select pg_temp.criar_conta('e7000000-0000-0000-0000-0000000000a1', 'vega.part@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Vega Part', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Vega Part, 1º INFO M, manhã'));
select pg_temp.criar_conta('e7000000-0000-0000-0000-0000000000a2', 'rigel.part@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Rigel Part', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Rigel Part, 1º INFO M, manhã'));
update public.matriculas set status = 'aprovado' where aluno_id = 'e7000000-0000-0000-0000-0000000000a1';

set local role authenticated;

-- Canal "professor"
select pg_temp.entrar('e7000000-0000-0000-0000-00000000000f');
select pg_temp.no_topico('professor');
select lives_ok($$ select pg_temp.falar() $$, 'o professor fala no canal "professor"');

select pg_temp.entrar('e7000000-0000-0000-0000-0000000000a1');
select throws_ok($$ select pg_temp.falar() $$, '42501', null, 'aluno não fala no canal "professor"');
select is((select count(*)::int from realtime.messages where topic = 'professor'), 1, 'aluno ouve o canal "professor"');

select pg_temp.no_topico('escola');
select lives_ok($$ select pg_temp.falar() $$, 'o canal "escola" continua aberto aos logados');

-- ids_dos_professores()
select ok('e7000000-0000-0000-0000-00000000000f'::uuid in (select public.ids_dos_professores()), 'aluno aprovado sabe qual conta é a do professor');

select pg_temp.entrar('e7000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.ids_dos_professores()), 0, 'aluno ainda não aprovado não recebe os ids');

select pg_temp.entrar('e7000000-0000-0000-0000-00000000000f');
select ok((select bool_and(p.papel = 'professor') from public.ids_dos_professores() i join public.perfis p on p.id = i), 'a lista só tem professores');

reset role;
set local role anon;
select throws_ok($$ select public.ids_dos_professores() $$, '42501', null, 'quem não está logado não chama ids_dos_professores');
reset role;

-- O professor não fica "off" no mapa
reset role;
insert into public.lugares_escola (perfil_id, andar, x, y, direcao, sentado)
values ('e7000000-0000-0000-0000-00000000000f', 'terreo', 100, 100, 'baixo', false);
set local role authenticated;
select pg_temp.entrar('e7000000-0000-0000-0000-0000000000a1');
select is((select count(*)::int from public.colegas_off_escola() where id = 'e7000000-0000-0000-0000-00000000000f'), 0, 'o professor não aparece entre os colegas "off"');
reset role;

-- Nome no chat
select is(privado.apelido_no_chat('e7000000-0000-0000-0000-00000000000f'), 'Prof. Fictício', 'no chat o professor aparece com o nome de exibição');
select isnt(privado.apelido_no_chat('e7000000-0000-0000-0000-0000000000a1'), 'Vega Part', 'aluno continua só com apelido no chat');

select * from finish();
rollback;
