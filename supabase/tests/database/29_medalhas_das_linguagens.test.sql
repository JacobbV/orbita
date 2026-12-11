-- Medalhas de JavaScript (vaga-lume), de HTML e CSS (joão-de-barro) e Poliglota. Nomes inventados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

create function pg_temp.criar_conta(p_id uuid, p_email text, p_meta jsonb default '{}')
returns void language sql as $$
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (p_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          p_email, p_meta, now(), now());
$$;

create function pg_temp.tem(p_aluno uuid, p_medalha text) returns boolean language sql as $$
  select exists (select 1 from public.medalhas_ganhas where aluno_id = p_aluno and medalha = p_medalha);
$$;

create function pg_temp.entrar(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.entrar(text) to authenticated;

select pg_temp.criar_conta('fc000000-0000-0000-0000-0000000000a1', 'luma.vagalume@academico.ifpb.edu.br', '{"nome": "Luma Vagalume"}');
select pg_temp.criar_conta('fc000000-0000-0000-0000-0000000000a2', 'tito.barro@academico.ifpb.edu.br', '{"nome": "Tito Barro"}');

-- 4 exercícios difíceis de cada linguagem, mais 1 em Python.
insert into public.exercicios (aula_id, titulo, enunciado, linguagem, dificuldade)
select null, l || ' ' || n, 'x', l, 3 from unnest(array['javascript', 'html']) l, generate_series(1, 4) n;
insert into public.exercicios (aula_id, titulo, enunciado, linguagem) values (null, 'python 1', 'x', 'python');

-- Luma: 3 exercícios de JavaScript certos de primeira, em 3 dias diferentes.
insert into public.entregas (exercicio_id, aluno_id, codigo, testes_certos, testes_total, nota, tentativa, situacao, criado_em)
select e.id, 'fc000000-0000-0000-0000-0000000000a1', 'console.log(1)', 1, 1, 10, 1, 'confirmada',
  now() - (right(e.titulo, 1)::int || ' days')::interval
from public.exercicios e where e.titulo in ('javascript 1', 'javascript 2', 'javascript 3');
-- Tito: 2 de HTML certos, 1 de HTML que não confere, 1 de JavaScript e 1 de Python.
insert into public.entregas (exercicio_id, aluno_id, codigo, testes_certos, testes_total, nota, tentativa, situacao)
select e.id, 'fc000000-0000-0000-0000-0000000000a2', '<p>1</p>', 1, 1, 10, 2,
  case when e.titulo = 'html 3' then 'nao_confere' else 'confirmada' end
from public.exercicios e where e.titulo in ('html 1', 'html 2', 'html 3', 'javascript 4', 'python 1');

select privado.conferir_medalhas('fc000000-0000-0000-0000-0000000000a1');
select privado.conferir_medalhas('fc000000-0000-0000-0000-0000000000a2');

select is((select count(*) from public.medalhas where codigo in ('vaga-lume', 'pote-de-vaga-lumes', 'lanterna-viva',
  'noite-de-vaga-lumes', 'joao-de-barro', 'casa-de-barro', 'mestre-de-obras', 'casa-pintada', 'poliglota')), 9::bigint,
  'as 9 medalhas novas estão no catálogo');
select ok(pg_temp.tem('fc000000-0000-0000-0000-0000000000a1', 'vaga-lume'), 'Vaga-lume: 3 exercícios em JavaScript');
select ok(pg_temp.tem('fc000000-0000-0000-0000-0000000000a1', 'noite-de-vaga-lumes'), 'Noite de Vaga-lumes: 3 difíceis de primeira');
select ok(not pg_temp.tem('fc000000-0000-0000-0000-0000000000a1', 'pote-de-vaga-lumes'), 'Pote de Vaga-lumes pede 5 dias');
select ok(not pg_temp.tem('fc000000-0000-0000-0000-0000000000a1', 'cobrinha'), 'JavaScript não conta para a série do Python');
select ok(not pg_temp.tem('fc000000-0000-0000-0000-0000000000a1', 'joao-de-barro'), 'JavaScript não conta para a série do HTML');
select ok(not pg_temp.tem('fc000000-0000-0000-0000-0000000000a2', 'joao-de-barro'), 'entrega que não confere não conta');
select ok(not pg_temp.tem('fc000000-0000-0000-0000-0000000000a2', 'casa-pintada'), 'Casa Pintada pede acerto de primeira');
select ok(pg_temp.tem('fc000000-0000-0000-0000-0000000000a2', 'poliglota'), 'Poliglota: acertou nas 3 linguagens');
select ok(not pg_temp.tem('fc000000-0000-0000-0000-0000000000a1', 'poliglota'), 'Poliglota pede as 3 linguagens');

select pg_temp.entrar('fc000000-0000-0000-0000-0000000000a2');
set local role authenticated;
select is((select atual from public.progresso_das_medalhas() where medalha = 'joao-de-barro'), 2, 'progresso: 2 de 3 em HTML e CSS');
select is((select atual from public.progresso_das_medalhas() where medalha = 'poliglota'), 3, 'progresso: 3 de 3 linguagens');
reset role;

select * from finish();
rollback;
