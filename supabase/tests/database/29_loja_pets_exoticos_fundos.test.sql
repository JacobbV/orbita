-- Testes da loja ampliada: pets, exóticos (cabeça e costas) e fundos do retrato.
-- Nomes inventados.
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

select pg_temp.criar_conta('1c000000-0000-0000-0000-00000000000f', 'docente.pets@academico.ifpb.edu.br', '{"nome": "Prof. Fictício Pets"}');
update public.perfis set papel = 'professor' where id = '1c000000-0000-0000-0000-00000000000f';
select pg_temp.criar_conta('1c000000-0000-0000-0000-0000000000a1', 'vega.pets@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Vega Pets', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text, 'quem_e_voce', 'Vega Pets, 1º INFO M, manhã'));
update public.matriculas set status = 'aprovado' where aluno_id = '1c000000-0000-0000-0000-0000000000a1';

-- Catálogo
select is((select count(*) from public.pecas where camada = 'pet' and na_loja and preco is not null), 6::bigint, '6 pets à venda');
select is((select count(*) from public.pecas where id like 'exotico-%' and na_loja and preco is not null), 6::bigint, '6 exóticos à venda');
select is((select count(*) from public.pecas where camada = 'fundo' and na_loja and preco is not null), 5::bigint, '5 fundos à venda');
select is((select count(*) from public.pecas where camada in ('pet', 'costas', 'fundo') and xp_minimo > 0), 0::bigint, 'nenhuma peça nova pede XP');
select is((select preco from public.pecas where id = 'exotico-asas'), 200, 'asas cósmicas custam 200');
select throws_ok($$ insert into public.pecas (id, camada, nome) values ('teste-camada', 'chapeu', 'Teste') $$, '23514', null,
  'camada desconhecida continua barrada');

-- Aluno: sem comprar não usa; com moedas compra e usa.
select pg_temp.entrar('1c000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select throws_ok($$ select public.salvar_avatar('{"pet": "pet-gato"}') $$, '22023', null, 'pet não comprado não entra no boneco');
select throws_ok($$ select public.salvar_avatar('{"fundo": "fundo-sertao"}') $$, '22023', null, 'fundo não comprado não entra no boneco');
select throws_ok($$ select public.comprar_peca('pet-gato') $$, '22023', 'Faltam 95 moedas para esta peça.', 'com 5 moedas não compra o gato');
reset role;

insert into public.moedas_eventos (aluno_id, quantidade, motivo, descricao, dado_por)
values ('1c000000-0000-0000-0000-0000000000a1', 400, 'professor', 'Teste de saldo', '1c000000-0000-0000-0000-00000000000f');

set local role authenticated;
select is((public.comprar_peca('pet-gato') ->> 'moedas')::integer, 305, 'compra o gato por 100');
select is((public.comprar_peca('exotico-asas') ->> 'moedas')::integer, 105, 'compra as asas por 200');
select is((public.comprar_peca('fundo-sertao') ->> 'moedas')::integer, 5, 'compra o fundo por 100');
select lives_ok($$ select public.salvar_avatar('{"pet": "pet-gato", "costas": "exotico-asas", "fundo": "fundo-sertao"}') $$,
  'boneco com pet, asas e fundo comprados');
select throws_ok($$ select public.salvar_avatar('{"fundo": "pet-gato"}') $$, '22023', null, 'peça na camada errada é recusada');
reset role;

-- Professor usa tudo sem comprar.
select pg_temp.entrar('1c000000-0000-0000-0000-00000000000f');
set local role authenticated;
select lives_ok($$ select public.salvar_avatar('{"pet": "pet-dragao", "costas": "exotico-jetpack", "fundo": "fundo-nebulosa", "acessorio-cabeca": "exotico-coroa"}') $$,
  'professor usa pet, costas, fundo e coroa sem comprar');
reset role;

select is((select escolhas ->> 'pet' from public.avatares where perfil_id = '1c000000-0000-0000-0000-0000000000a1'), 'pet-gato', 'o pet fica salvo no boneco');

select * from finish();
rollback;
