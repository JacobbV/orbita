-- Testes das peças raras de chefe: só quem derrota o chefe usa a peça, e ela sai
-- do boneco se a derrota for retirada. Nomes inventados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

create function pg_temp.criar_conta(p_id uuid, p_email text, p_meta jsonb default '{}')
returns void language sql as $$
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (p_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          p_email, p_meta, now(), now());
$$;

create function pg_temp.entrar(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

create temp table ids (nome text primary key, id bigint);
create function pg_temp.id(p_nome text) returns bigint language sql as $$ select id from ids where nome = p_nome $$;

grant execute on function pg_temp.entrar(text), pg_temp.id(text) to anon, authenticated;
grant select, insert on ids to authenticated;

select is(privado.chave_do_chefe('  Kraken   Assíncrono '), 'kraken assincrono', 'a chave tira acento, caixa e espaços sobrando');
select is((select count(*) from public.pecas where chefe_chave is not null), 4::bigint, 'quatro peças raras de chefe no catálogo');
select ok((select bool_and(preco is null and not na_loja) from public.pecas where chefe_chave is not null),
  'peças de chefe não têm preço nem ficam na loja');

select pg_temp.criar_conta('e7000000-0000-0000-0000-00000000000f', 'docente.trofeu@academico.ifpb.edu.br');
update public.perfis set papel = 'professor' where id = 'e7000000-0000-0000-0000-00000000000f';
select pg_temp.criar_conta('e7000000-0000-0000-0000-0000000000a1', 'vega.trofeu@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Vega Troféu',
    'turma_disciplina_id', (select td.id from public.turma_disciplinas td join public.turmas t on t.id = td.turma_id
                            join public.disciplinas d on d.id = td.disciplina_id
                            where t.nome = '1º INFO M' and d.sigla = 'ALG')::text,
    'quem_e_voce', 'Vega Troféu, 1º INFO M, manhã'));
update public.matriculas set status = 'aprovado' where aluno_id = 'e7000000-0000-0000-0000-0000000000a1';

with e as (
  insert into public.exercicios (aula_id, titulo, enunciado, dificuldade)
  select a.id, 'Sistema de pedidos', 'Imprima o total do pedido.', 3
  from public.aulas a join public.unidades u on u.id = a.unidade_id join public.disciplinas d on d.id = u.disciplina_id
  where d.sigla = 'ALG' and u.numero = 2 and a.numero = 6
  returning id, aula_id
) insert into ids select 'desafio', id from e;
insert into public.testes (exercicio_id, tipo, entrada, saida_esperada) values
  (pg_temp.id('desafio'), 'visivel', '', '10');
with c as (
  insert into public.chefes (unidade_id, nome, exercicio_id)
  select u.id, 'Hidra do If', pg_temp.id('desafio')
  from public.unidades u join public.disciplinas d on d.id = u.disciplina_id where d.sigla = 'ALG' and u.numero = 2
  returning id
) insert into ids select 'chefe', id from c;
insert into public.liberacoes (turma_disciplina_id, aula_id)
select td.id, e.aula_id from public.turma_disciplinas td
join public.turmas t on t.id = td.turma_id join public.disciplinas d on d.id = td.disciplina_id,
     public.exercicios e
where t.nome = '1º INFO M' and d.sigla = 'ALG' and e.id = pg_temp.id('desafio');
insert into public.chefes_liberados (turma_disciplina_id, chefe_id)
select td.id, pg_temp.id('chefe') from public.turma_disciplinas td
join public.turmas t on t.id = td.turma_id join public.disciplinas d on d.id = td.disciplina_id
where t.nome = '1º INFO M' and d.sigla = 'ALG';

set local role authenticated;

select pg_temp.entrar('e7000000-0000-0000-0000-0000000000a1');
select is(public.pecas_de_chefe_ganhas(), '{}'::text[], 'sem derrota, nenhuma peça de chefe ganha');
select throws_ok($$ select public.salvar_avatar('{"pet": "pet-hidra"}'::jsonb) $$,
  '22023', 'Peça indisponível: pet-hidra.', 'sem derrotar o chefe, a peça não entra no boneco');

select public.entregar(pg_temp.id('desafio'), 'print(10)', 1);
select is(public.pecas_de_chefe_ganhas(), array['pet-hidra'], 'derrotou a Hidra do If: ganha a Mini-hidra');
select lives_ok($$ select public.salvar_avatar('{"pet": "pet-hidra"}'::jsonb) $$, 'agora a peça entra no boneco');
select throws_ok($$ select public.salvar_avatar('{"acessorio-cabeca": "chefe-bugzilla"}'::jsonb) $$,
  '22023', 'Peça indisponível: chefe-bugzilla.', 'a peça de outro chefe continua trancada');

-- Reconferência que não confere: a derrota sai e a peça sai do boneco.
select pg_temp.entrar('e7000000-0000-0000-0000-00000000000f');
select public.conferir_entrega((select max(id) from public.entregas where aluno_id = 'e7000000-0000-0000-0000-0000000000a1'), false);
select pg_temp.entrar('e7000000-0000-0000-0000-0000000000a1');
select is(public.pecas_de_chefe_ganhas(), '{}'::text[], 'derrota retirada: a peça deixa de valer');
select is((select escolhas ? 'pet' from public.avatares where perfil_id = 'e7000000-0000-0000-0000-0000000000a1'), false,
  'e sai do boneco');

select * from finish();
rollback;
