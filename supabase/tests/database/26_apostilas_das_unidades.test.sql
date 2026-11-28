-- Apostila em PDF por unidade: só abre quem vê alguma aula da unidade. Nomes inventados.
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

create function pg_temp.unidade(p_sigla text, p_numero int) returns bigint language sql as $$
  select u.id from public.unidades u join public.disciplinas d on d.id = u.disciplina_id
  where d.sigla = p_sigla and u.numero = p_numero;
$$;

grant execute on function pg_temp.oferta(text, text), pg_temp.unidade(text, int) to authenticated;

delete from public.liberacoes;

select pg_temp.criar_conta('fc000000-0000-0000-0000-00000000000f', 'professor.apostila@academico.ifpb.edu.br');
update public.perfis set papel = 'professor' where id = 'fc000000-0000-0000-0000-00000000000f';
select pg_temp.criar_conta('fc000000-0000-0000-0000-0000000000a1', 'lia.apostila@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Lia Apostila', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text,
    'quem_e_voce', 'Lia Apostila, 1º INFO M, manhã'));
update public.matriculas set status = 'aprovado' where aluno_id = 'fc000000-0000-0000-0000-0000000000a1';

-- Professor envia as apostilas das unidades 1 e 2 e libera só uma aula da unidade 1.
select set_config('request.jwt.claims', '{"sub": "fc000000-0000-0000-0000-00000000000f", "role": "authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$ insert into public.apostilas_unidade (unidade_id, caminho_storage) values
       (pg_temp.unidade('ALG', 1), 'unidades/' || pg_temp.unidade('ALG', 1) || '/apostila-1.pdf'),
       (pg_temp.unidade('ALG', 2), 'unidades/' || pg_temp.unidade('ALG', 2) || '/apostila-1.pdf') $$,
  'professor registra apostilas');
select throws_ok(
  $$ insert into public.apostilas_unidade (unidade_id, caminho_storage) values (pg_temp.unidade('ALG', 3), 'qualquer.pdf') $$,
  '23514', null, 'caminho fora do padrão é recusado');
insert into public.liberacoes (turma_disciplina_id, aula_id)
select pg_temp.oferta('1º INFO M', 'ALG'), a.id from public.aulas a
where a.unidade_id = pg_temp.unidade('ALG', 1) order by a.numero limit 1;
select is((select count(*)::int from public.apostilas_unidade), 2, 'professor vê as duas');
reset role;

select set_config('request.jwt.claims', '{"sub": "fc000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.apostilas_unidade), 1, 'aluno vê só a da unidade com aula liberada');
select is((select unidade_id from public.apostilas_unidade), pg_temp.unidade('ALG', 1), 'e é a da unidade 1');
select ok(privado.pode_ler_apostila('unidades/' || pg_temp.unidade('ALG', 1) || '/apostila-1.pdf'), 'aluno lê o arquivo da unidade 1');
select ok(not privado.pode_ler_apostila('unidades/' || pg_temp.unidade('ALG', 2) || '/apostila-1.pdf'), 'aluno não lê o arquivo da unidade 2');
select throws_ok(
  $$ insert into public.apostilas_unidade (unidade_id, caminho_storage) values (pg_temp.unidade('ALG', 3), 'unidades/1/apostila-9.pdf') $$,
  '42501', null, 'aluno não registra apostila');

select * from finish();
rollback;
