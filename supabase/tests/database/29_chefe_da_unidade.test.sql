-- Testes do chefe da unidade: cadastro no painel, liberação por turma,
-- derrota com XP a confirmar e reconferência. Nomes inventados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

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

create function pg_temp.aula(p_sigla text, p_unidade int, p_numero int) returns bigint language sql as $$
  select a.id from public.aulas a
  join public.unidades u on u.id = a.unidade_id
  join public.disciplinas d on d.id = u.disciplina_id
  where d.sigla = p_sigla and u.numero = p_unidade and a.numero = p_numero;
$$;

create function pg_temp.unidade(p_sigla text, p_numero int) returns bigint language sql as $$
  select u.id from public.unidades u join public.disciplinas d on d.id = u.disciplina_id
  where d.sigla = p_sigla and u.numero = p_numero;
$$;

create function pg_temp.entrar(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

create temp table ids (nome text primary key, id bigint);
create function pg_temp.id(p_nome text) returns bigint language sql as $$ select id from ids where nome = p_nome $$;

create function pg_temp.entrega(p_aluno text) returns bigint language sql as $$
  select max(id) from public.entregas where aluno_id = p_aluno::uuid and exercicio_id = pg_temp.id('desafio');
$$;

create function pg_temp.derrota(p_aluno text) returns text language sql as $$
  select coalesce((select situacao from public.chefes_derrotados
                   where chefe_id = pg_temp.id('chefe') and aluno_id = p_aluno::uuid), 'nenhuma');
$$;

create function pg_temp.medalha(p_aluno text) returns boolean language sql as $$
  select exists (select 1 from public.medalhas_ganhas where aluno_id = p_aluno::uuid and medalha = 'chefe-derrotado');
$$;

create function pg_temp.xp_chefe(p_aluno text) returns text language sql as $$
  select coalesce(string_agg(quantidade || ':' || situacao, ','), 'nenhum') from public.xp_eventos
  where aluno_id = p_aluno::uuid and motivo = 'chefe';
$$;

grant execute on function pg_temp.oferta(text, text), pg_temp.aula(text, int, int), pg_temp.unidade(text, int),
  pg_temp.entrar(text), pg_temp.id(text), pg_temp.entrega(text), pg_temp.derrota(text), pg_temp.xp_chefe(text), pg_temp.medalha(text)
  to anon, authenticated;
grant select, insert on ids to authenticated;

select pg_temp.criar_conta('e6000000-0000-0000-0000-00000000000f', 'docente.chefe@academico.ifpb.edu.br');
update public.perfis set papel = 'professor' where id = 'e6000000-0000-0000-0000-00000000000f';

-- Dois alunos do 1º INFO M e um do 1º INFO V, todos aprovados em Algoritmos.
select pg_temp.criar_conta('e6000000-0000-0000-0000-0000000000a1', 'vega.chefe@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Vega Chefe', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Vega Chefe, 1º INFO M, manhã'));
select pg_temp.criar_conta('e6000000-0000-0000-0000-0000000000a2', 'rigel.chefe@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Rigel Chefe', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Rigel Chefe, 1º INFO M, manhã'));
select pg_temp.criar_conta('e6000000-0000-0000-0000-0000000000a3', 'altair.chefe@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Altair Chefe', 'turma_disciplina_id', pg_temp.oferta('1º INFO V', 'ALG')::text,
    'quem_e_voce', 'Altair Chefe, 1º INFO V, tarde'));
update public.matriculas set status = 'aprovado'
where aluno_id in ('e6000000-0000-0000-0000-0000000000a1', 'e6000000-0000-0000-0000-0000000000a2',
                   'e6000000-0000-0000-0000-0000000000a3');

-- O desafio fica na última aula da unidade II; outro exercício fica na unidade I.
with e as (
  insert into public.exercicios (aula_id, titulo, enunciado, dificuldade)
  values (pg_temp.aula('ALG', 2, 6), 'Sistema de pedidos', 'Imprima o total do pedido.', 3)
  returning id
) insert into ids select 'desafio', id from e;
with e as (
  insert into public.exercicios (aula_id, titulo, enunciado)
  values (pg_temp.aula('ALG', 1, 1), 'Olá', 'Imprima olá.')
  returning id
) insert into ids select 'outra-unidade', id from e;
insert into public.testes (exercicio_id, tipo, entrada, saida_esperada) values
  (pg_temp.id('desafio'), 'visivel', '', '10'),
  (pg_temp.id('desafio'), 'oculto', '', '10');

set local role authenticated;

-- ---------------------------------------------------------------------------
-- Painel: cadastro do chefe
-- ---------------------------------------------------------------------------
select pg_temp.entrar('e6000000-0000-0000-0000-0000000000a1');
select throws_ok(format('select public.salvar_chefe(%s, %L, %s)', pg_temp.unidade('ALG', 2), 'Hidra do If', pg_temp.id('desafio')),
  '42501', 'Só o professor pode fazer isso.', 'aluno não cadastra chefe');
select throws_ok($$ insert into public.chefes (unidade_id, nome) values (pg_temp.unidade('ALG', 2), 'Falso') $$,
  '42501', null, 'aluno não escreve na tabela de chefes');

select pg_temp.entrar('e6000000-0000-0000-0000-00000000000f');
select throws_ok(format('select public.salvar_chefe(%s, %L, %s)', pg_temp.unidade('ALG', 2), 'Hidra do If', pg_temp.id('outra-unidade')),
  '22023', 'Escolha um exercício de uma aula desta unidade.', 'exercício de outra unidade é recusado');
select throws_ok(format('select public.salvar_chefe(%s, %L, null)', pg_temp.unidade('ALG', 2), ' H '),
  '22023', 'O nome do chefe precisa ter de 2 a 40 letras.', 'nome curto demais é recusado');
select lives_ok(format('insert into ids select %L, public.salvar_chefe(%s, %L, %s)',
    'chefe', pg_temp.unidade('ALG', 2), 'Hidra do If', pg_temp.id('desafio')),
  'professor cadastra o chefe da unidade II');
select throws_ok(format('select public.liberar_chefe(%s, %s, true)', pg_temp.oferta('1º INFO M', 'ALG'), pg_temp.id('chefe')),
  '22023', 'Libere antes a aula do exercício do desafio nesta turma.', 'não liga o chefe com a aula do desafio bloqueada');

insert into public.liberacoes (turma_disciplina_id, aula_id)
values (pg_temp.oferta('1º INFO M', 'ALG'), pg_temp.aula('ALG', 2, 6)),
       (pg_temp.oferta('1º INFO V', 'ALG'), pg_temp.aula('ALG', 2, 6));

select throws_ok(format('select public.liberar_chefe(%s, %s, true)', pg_temp.oferta('3º INFO M', 'WEB'), pg_temp.id('chefe')),
  '22023', 'Este chefe não é da disciplina desta turma.', 'não liga o chefe em turma de outra disciplina');
select lives_ok(format('select public.liberar_chefe(%s, %s, true)', pg_temp.oferta('1º INFO M', 'ALG'), pg_temp.id('chefe')),
  'professor liga o chefe no 1º INFO M');
select is((select nome || ':' || liberado || ':' || aula_liberada || ':' || derrotados
           from public.chefes_do_painel(pg_temp.oferta('1º INFO M', 'ALG'))), 'Hidra do If:true:true:0',
  'o painel mostra o chefe ligado, com a aula liberada e ninguém que venceu');
select throws_ok(format('select public.salvar_chefe(%s, %L, null)', pg_temp.unidade('ALG', 2), 'Hidra do If'),
  '22023', 'Desligue o chefe em todas as turmas antes de trocar o desafio.', 'não troca o desafio com o chefe ligado');
select lives_ok(format('select public.salvar_chefe(%s, %L, %s)', pg_temp.unidade('ALG', 2), 'Hidra do Elif', pg_temp.id('desafio')),
  'renomear sem trocar o desafio pode, mesmo ligado');

-- ---------------------------------------------------------------------------
-- Aluno: leitura e derrota
-- ---------------------------------------------------------------------------
select pg_temp.entrar('e6000000-0000-0000-0000-0000000000a3');
select is((select count(*)::int from public.chefes where id = pg_temp.id('chefe')), 1, 'aluno lê o nome do chefe');
select is((select count(*)::int from public.chefes_liberados where chefe_id = pg_temp.id('chefe')), 0,
  'aluno de outra turma não vê o chefe ligado no 1º INFO M');
select throws_ok($$ select public.chefes_do_painel(1) $$, '42501', 'Só o professor pode fazer isso.', 'aluno não abre o painel dos chefes');

select pg_temp.entrar('e6000000-0000-0000-0000-0000000000a2');
select lives_ok(format('select public.entregar(%s, %L, 1)', pg_temp.id('desafio'), 'print(5)'), 'entrega com um teste errado');
select is(pg_temp.derrota('e6000000-0000-0000-0000-0000000000a2'), 'nenhuma', 'acertar só parte não derrota o chefe');

select pg_temp.entrar('e6000000-0000-0000-0000-0000000000a1');
select lives_ok(format('select public.entregar(%s, %L, 2)', pg_temp.id('desafio'), 'print(10)'), 'entrega que acerta tudo');
select is(pg_temp.derrota('e6000000-0000-0000-0000-0000000000a1') || '|' || pg_temp.xp_chefe('e6000000-0000-0000-0000-0000000000a1'),
  'a_confirmar|100:a_confirmar', 'chefe derrotado com 100 XP a confirmar');
select ok(pg_temp.medalha('e6000000-0000-0000-0000-0000000000a1'), 'quem derrota o chefe ganha a medalha Chefe Derrotado');
select throws_ok($$ delete from public.chefes_derrotados $$, '42501', null, 'aluno não mexe na tabela de derrotas');

-- ---------------------------------------------------------------------------
-- Reconferência
-- ---------------------------------------------------------------------------
select pg_temp.entrar('e6000000-0000-0000-0000-00000000000f');
select public.conferir_entrega(pg_temp.entrega('e6000000-0000-0000-0000-0000000000a1'), false);
select is(pg_temp.derrota('e6000000-0000-0000-0000-0000000000a1') || '|' || pg_temp.xp_chefe('e6000000-0000-0000-0000-0000000000a1'),
  'retirada|100:retirado', 'reconferência que não confere retira a derrota e o XP');
select ok(not pg_temp.medalha('e6000000-0000-0000-0000-0000000000a1'), 'sem derrota valendo, a medalha sai');
select public.refazer_conferencia(pg_temp.entrega('e6000000-0000-0000-0000-0000000000a1'), 2, true);
select is(pg_temp.derrota('e6000000-0000-0000-0000-0000000000a1') || '|' || pg_temp.xp_chefe('e6000000-0000-0000-0000-0000000000a1'),
  'confirmada|100:confirmado', 'conferida de novo, a derrota volta sem dar XP em dobro');
select ok(pg_temp.medalha('e6000000-0000-0000-0000-0000000000a1'), 'conferida de novo, a medalha volta');

-- ---------------------------------------------------------------------------
-- Chefe ligado depois da entrega
-- ---------------------------------------------------------------------------
select pg_temp.entrar('e6000000-0000-0000-0000-0000000000a3');
select public.entregar(pg_temp.id('desafio'), 'print(10)', 2);
select is(pg_temp.derrota('e6000000-0000-0000-0000-0000000000a3'), 'nenhuma', 'com o chefe desligado na turma, ainda não vence');
select pg_temp.entrar('e6000000-0000-0000-0000-00000000000f');
select public.liberar_chefe(pg_temp.oferta('1º INFO V', 'ALG'), pg_temp.id('chefe'), true);
select is(pg_temp.derrota('e6000000-0000-0000-0000-0000000000a3'), 'a_confirmar', 'ao ligar o chefe, quem já tinha acertado vence');
select is((select derrotados from public.chefes_do_painel(pg_temp.oferta('1º INFO M', 'ALG'))), 1,
  'o painel conta só quem venceu na turma escolhida');

-- ---------------------------------------------------------------------------
-- Remover
-- ---------------------------------------------------------------------------
select lives_ok(format('select public.remover_chefe(%s)', pg_temp.unidade('ALG', 2)), 'professor remove o chefe');
select is(pg_temp.xp_chefe('e6000000-0000-0000-0000-0000000000a1'), '100:confirmado', 'o XP já ganho fica com o aluno');

select * from finish();
rollback;
