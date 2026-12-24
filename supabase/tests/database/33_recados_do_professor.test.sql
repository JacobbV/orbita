-- Professor participante, etapa 3: recados do professor e sininho. Nomes inventados.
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

select pg_temp.criar_conta('e9000000-0000-0000-0000-00000000000f', 'docente.rec@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Prof. Recado'));
update public.perfis set papel = 'professor' where id = 'e9000000-0000-0000-0000-00000000000f';
select pg_temp.criar_conta('e9000000-0000-0000-0000-0000000000a1', 'vega.rec@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Vega Recado', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Vega Recado, 1º INFO M, manhã'));
select pg_temp.criar_conta('e9000000-0000-0000-0000-0000000000a2', 'lira.rec@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Lira Recado', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Lira Recado, 1º INFO M, manhã'));
select pg_temp.criar_conta('e9000000-0000-0000-0000-0000000000a3', 'orion.rec@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Orion Pendente', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Orion Pendente, 1º INFO M, manhã'));
update public.matriculas set status = 'aprovado'
  where aluno_id in ('e9000000-0000-0000-0000-0000000000a1', 'e9000000-0000-0000-0000-0000000000a2');

set local role authenticated;

-- Professor
select pg_temp.entrar('e9000000-0000-0000-0000-00000000000f');
select isnt(public.mandar_recado_ao_aluno('e9000000-0000-0000-0000-0000000000a1', '  Passa na COPED amanhã.  '), null, 'o professor escreve para um aluno');
select throws_ok($$ select public.mandar_recado_ao_aluno('e9000000-0000-0000-0000-0000000000a3', 'Oi') $$, 'P0002', 'Aluno não encontrado entre os aprovados.', 'só para aluno aprovado');
select throws_ok($$ select public.mandar_recado_ao_aluno('e9000000-0000-0000-0000-0000000000a1', '   ') $$, '22023', 'Escreva o recado antes de enviar.', 'recado vazio não vai');
select throws_ok($$ select public.mandar_recado_ao_aluno('e9000000-0000-0000-0000-0000000000a1', repeat('a', 601)) $$, '22023', 'O recado pode ter no máximo 600 letras.', 'no máximo 600 letras');
select cmp_ok(public.mandar_aviso_a_turma((select id from public.turmas where nome = '1º INFO M' limit 1), 'Prova na sexta.'), '>=', 2, 'aviso para a turma chega a cada aprovado');
select is((select count(*)::int from public.mensagens_do_professor where aluno_id = 'e9000000-0000-0000-0000-0000000000a3'), 0, 'quem não foi aprovado não recebe o aviso');
select ok(exists (select 1 from public.destinos_dos_recados() where tipo = 'aluno' and rotulo = 'Vega Recado'), 'destinos: aluno aprovado aparece');
select ok(not exists (select 1 from public.destinos_dos_recados() where rotulo = 'Orion Pendente'), 'destinos: pendente não aparece');
select ok((select (select id::text from public.turmas where nome = '1º INFO M' limit 1) = any(turmas) from public.destinos_dos_recados() where tipo = 'aluno' and rotulo = 'Vega Recado'),
  'destinos: o aluno diz a turma dele');
select is((select turmas from public.destinos_dos_recados() where tipo = 'turma' and rotulo = '1º INFO M'),
  array[(select id::text from public.turmas where nome = '1º INFO M' limit 1)], 'destinos: a turma diz o próprio id');
select ok(exists (select 1 from public.recados_enviados_pelo_professor() where turma = '1º INFO M' and total >= 2 and lidas = 0), 'enviados: aviso da turma com quantos leram');

-- Registrado: ninguém edita nem apaga (nem com permissão de dono da tabela)
reset role;
select throws_ok($$ update public.mensagens_do_professor set texto = 'outro' where aluno_id = 'e9000000-0000-0000-0000-0000000000a1' $$, '42501', 'Recado do professor não pode ser editado.', 'o texto não muda');
select throws_ok($$ delete from public.mensagens_do_professor where aluno_id = 'e9000000-0000-0000-0000-0000000000a1' $$, '42501', 'Recado do professor não pode ser apagado.', 'o recado não some');
set local role authenticated;

-- Aluno
select pg_temp.entrar('e9000000-0000-0000-0000-0000000000a1');
select is((select count(*)::int from public.meus_avisos() where not lido), 2, 'o aluno tem 2 avisos novos no sininho');
select is((select de from public.meus_avisos() where tipo = 'recado'), 'Prof. Recado', 'com o nome do professor');
select is((select texto from public.meus_avisos() where tipo = 'recado'), 'Passa na COPED amanhã.', 'texto sem espaços sobrando');
select throws_ok($$ select public.mandar_recado_ao_aluno('e9000000-0000-0000-0000-0000000000a2', 'Oi') $$, '42501', 'Só o professor pode fazer isso.', 'aluno não manda recado como professor');
select is((select count(*)::int from public.mensagens_do_professor where aluno_id <> 'e9000000-0000-0000-0000-0000000000a1'), 0, 'o aluno não vê os recados dos colegas');
select public.marcar_avisos_lidos();
select is((select count(*)::int from public.meus_avisos() where not lido), 0, 'abrir o sininho marca como lido');

select pg_temp.entrar('e9000000-0000-0000-0000-00000000000f');
select ok(exists (select 1 from public.recados_enviados_pelo_professor() where turma = '1º INFO M' and lidas = 1), 'o professor vê que um aluno leu');

select * from finish();
rollback;
