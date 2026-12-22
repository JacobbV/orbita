-- Professor participante, etapa 2: alunos na escola. Nomes inventados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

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

select pg_temp.criar_conta('e8000000-0000-0000-0000-00000000000f', 'docente.conv@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Prof. Convite'));
update public.perfis set papel = 'professor' where id = 'e8000000-0000-0000-0000-00000000000f';
select pg_temp.criar_conta('e8000000-0000-0000-0000-0000000000a1', 'vega.conv@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Vega Convite', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Vega Convite, 1º INFO M, manhã'));
update public.matriculas set status = 'aprovado' where aluno_id = 'e8000000-0000-0000-0000-0000000000a1';

set local role authenticated;

select pg_temp.entrar('e8000000-0000-0000-0000-00000000000f');
select is((select nome from public.alunos_na_escola(array['e8000000-0000-0000-0000-0000000000a1'::uuid])), 'Vega Convite', 'o professor vê o nome de quem está na escola');
select is((select turmas from public.alunos_na_escola(array['e8000000-0000-0000-0000-0000000000a1'::uuid])), '1º INFO M', 'e a turma');
select is((select count(*)::int from public.alunos_na_escola(array['e8000000-0000-0000-0000-00000000000f'::uuid])), 0, 'professor não entra na lista de alunos');
select throws_ok($$ select * from public.alunos_na_escola(array_fill('e8000000-0000-0000-0000-0000000000a1'::uuid, array[61])) $$, '22023', 'No máximo 60 alunos por vez.', 'no máximo 60 ids');

select pg_temp.entrar('e8000000-0000-0000-0000-0000000000a1');
select throws_ok($$ select * from public.alunos_na_escola(array['e8000000-0000-0000-0000-0000000000a1'::uuid]) $$, '42501', 'Só o professor pode fazer isso.', 'aluno não chama a função');

select * from finish();
rollback;
