-- Testes da sala da turma. Nomes inventados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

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

select pg_temp.criar_conta('e6000000-0000-0000-0000-00000000000f', 'docente.sala@academico.ifpb.edu.br');
update public.perfis set papel = 'professor' where id = 'e6000000-0000-0000-0000-00000000000f';

select pg_temp.criar_conta('e6000000-0000-0000-0000-0000000000a1', 'rigel.sala@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Rigel Sala', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Rigel Sala, 1º INFO M, manhã'));
select pg_temp.criar_conta('e6000000-0000-0000-0000-0000000000a2', 'deneb.sala@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Deneb Sala', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Deneb Sala, 1º INFO M, manhã'));
select pg_temp.criar_conta('e6000000-0000-0000-0000-0000000000a3', 'sirius.sala@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Sirius Sala', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Sirius Sala, 1º INFO M, manhã'));
select pg_temp.criar_conta('e6000000-0000-0000-0000-0000000000a4', 'vega.sala@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Vega Sala', 'turma_disciplina_id', pg_temp.oferta('3º INFO M', 'WEB')::text,
    'quem_e_voce', 'Vega Sala, 3º INFO M, manhã'));
update public.matriculas set status = 'aprovado'
where aluno_id in ('e6000000-0000-0000-0000-0000000000a1', 'e6000000-0000-0000-0000-0000000000a2',
                   'e6000000-0000-0000-0000-0000000000a4');
update public.perfis set apelido = 'Cometa Veloz' where id = 'e6000000-0000-0000-0000-0000000000a1';
update public.perfis set apelido = 'Pulsar Atento' where id = 'e6000000-0000-0000-0000-0000000000a2';

set local role authenticated;

select pg_temp.entrar('e6000000-0000-0000-0000-0000000000a1');
select is((select count(*)::int from public.colegas_da_turma(pg_temp.oferta('1º INFO M', 'ALG'))), 2,
  'aluno aprovado vê os colegas aprovados da disciplina (e a si mesmo)');
select is((select array_agg(apelido) from public.colegas_da_turma(pg_temp.oferta('1º INFO M', 'ALG'))),
  array['Cometa Veloz', 'Pulsar Atento'], 'em ordem alfabética de apelido');
select is((select count(*)::int from public.colegas_da_turma(pg_temp.oferta('1º INFO M', 'ALG')) where eh_voce), 1,
  'ele sabe qual linha é a dele');
select is((select patente from public.colegas_da_turma(pg_temp.oferta('1º INFO M', 'ALG')) where eh_voce), 'Cadete',
  'a patente vem pronta e sem XP em número');
select throws_ok($$ select * from public.colegas_da_turma(pg_temp.oferta('3º INFO M', 'WEB')) $$, '42501',
  'Você só vê a sala da sua turma.', 'aluno de outra turma não vê');

select pg_temp.entrar('e6000000-0000-0000-0000-0000000000a3');
select throws_ok($$ select * from public.colegas_da_turma(pg_temp.oferta('1º INFO M', 'ALG')) $$, '42501',
  'Você só vê a sala da sua turma.', 'aluno ainda não aprovado não vê');

select pg_temp.entrar('e6000000-0000-0000-0000-00000000000f');
select is((select count(*)::int from public.colegas_da_turma(pg_temp.oferta('1º INFO M', 'ALG'))), 2,
  'professor vê a sala de qualquer turma, sem aparecer na lista');
select set_config('request.jwt.claims', '{}', true);
select throws_ok($$ select * from public.colegas_da_turma(1) $$, '42501', 'Entre na sua conta para ver a sala da turma.', 'sem login não vê');

select * from finish();
rollback;
