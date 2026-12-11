-- Testes do último lugar na escola virtual e dos colegas "off". Nomes inventados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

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

select pg_temp.criar_conta('e5000000-0000-0000-0000-00000000000f', 'docente.lugar@academico.ifpb.edu.br');
update public.perfis set papel = 'professor' where id = 'e5000000-0000-0000-0000-00000000000f';

-- Duas turmas diferentes: a escola é uma só para todas.
select pg_temp.criar_conta('e5000000-0000-0000-0000-0000000000a1', 'vega.lugar@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Vega Lugar', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Vega Lugar, 1º INFO M, manhã'));
select pg_temp.criar_conta('e5000000-0000-0000-0000-0000000000a2', 'rigel.lugar@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Rigel Lugar', 'turma_disciplina_id', pg_temp.oferta('3º INFO V', 'WEB')::text,
    'quem_e_voce', 'Rigel Lugar, 3º INFO V, tarde'));
select pg_temp.criar_conta('e5000000-0000-0000-0000-0000000000a3', 'altair.lugar@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Altair Lugar', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Altair Lugar, 1º INFO M, manhã'));
update public.matriculas set status = 'aprovado'
where aluno_id in ('e5000000-0000-0000-0000-0000000000a1', 'e5000000-0000-0000-0000-0000000000a2');

set local role authenticated;
select pg_temp.entrar('e5000000-0000-0000-0000-0000000000a1');
select lives_ok($$ select public.salvar_lugar_escola('terreo', 120, 200, 'cima', true) $$, 'aluno aprovado guarda o lugar');
select lives_ok($$ select public.salvar_lugar_escola('superior', 300, 150, 'baixo', false) $$, 'guardar de novo troca o lugar');
select is((select andar || ':' || x || ':' || y || ':' || sentado from public.meu_lugar_escola()), 'superior:300:150:false', 'ele lê o próprio lugar');
select throws_ok($$ select public.salvar_lugar_escola('terreo', 5000, 10, 'cima', false) $$, '22023', 'Lugar inválido.', 'ponto fora do mapa é recusado');
select throws_ok($$ select public.salvar_lugar_escola('subsolo', 10, 10, 'cima', false) $$, '22023', 'Lugar inválido.', 'andar que não existe é recusado');
select throws_ok($$ select count(*) from public.lugares_escola $$, '42501', null, 'ninguém lê a tabela direto');

select pg_temp.entrar('e5000000-0000-0000-0000-0000000000a2');
select lives_ok($$ select public.salvar_lugar_escola('terreo', 50, 60, 'esquerda', true) $$, 'aluno de outra turma também guarda');
select is((select count(*)::int from public.colegas_off_escola()), 1, 'ele vê o colega de outra turma off, e não a si mesmo');
select is((select x from public.colegas_off_escola()), 300, 'o colega aparece no último lugar');
select ok((select (to_jsonb(c) ? 'nome') = false and (to_jsonb(c) ? 'email') = false from public.colegas_off_escola() c), 'a lista não traz nome nem e-mail');

select pg_temp.entrar('e5000000-0000-0000-0000-0000000000a3');
select throws_ok($$ select public.salvar_lugar_escola('terreo', 50, 60, 'cima', false) $$, '42501', 'Você ainda não foi aprovado em uma turma.', 'aluno pendente não guarda lugar');
select is((select count(*)::int from public.colegas_off_escola()), 0, 'aluno pendente não vê ninguém');

select * from finish();
rollback;
