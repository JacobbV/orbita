-- Esquadrão Órbita no banco: pontuação e ranking. Nomes inventados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(2);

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

create function pg_temp.turma(p_turma text) returns bigint language sql as $$
  select id from public.turmas where nome = p_turma;
$$;

create function pg_temp.entrar(p_id text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.entrar(text) to authenticated;

create function pg_temp.aluno(p_id uuid, p_nome text, p_email text, p_turma text) returns void language plpgsql as $$
begin
  perform pg_temp.criar_conta(p_id, p_email,
    jsonb_build_object('nome', p_nome, 'turma_disciplina_id', pg_temp.oferta(p_turma, case when p_turma like '3%' then 'WEB' else 'ALG' end)::text,
      'quem_e_voce', p_nome || ', ' || p_turma || ', manhã'));
  update public.matriculas set status = 'aprovado' where aluno_id = p_id;
end;
$$;


select pg_temp.aluno('fd000000-0000-0000-0000-0000000000a1', 'Vega Nave', 'vega.nave@academico.ifpb.edu.br', '1º INFO M');
select pg_temp.entrar('fd000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select is((select melhor from public.registrar_pontuacao_jogo('nave', 'medio', 4200)), 4200, 'o jogo de naves guarda a pontuação');
select is((select melhor from public.registrar_pontuacao_jogo('corrida', 'facil', 100)), 100, 'a corrida continua aceita');

select * from finish();
rollback;
