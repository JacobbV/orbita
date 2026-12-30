-- Testes da garagem da Corrida Orbital. Nomes inventados.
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


select pg_temp.aluno('fd000000-0000-0000-0000-0000000000a1', 'Vela Garagem', 'vela.garagem@academico.ifpb.edu.br', '1º INFO M');

create function pg_temp.esperar_um_minuto() returns void language sql as $$
  update public.corrida_pilotos set ultima_corrida = now() - interval '2 minutes';
$$;

select pg_temp.entrar('fd000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select is((public.corrida_garagem() ->> 'moedas')::int, 5, 'começa com as 5 moedinhas de boas-vindas');
select is(public.corrida_terminar('saturno', 1, 1500) ->> 'ganhou_moeda', 'true', 'pódio rende uma moedinha');
select is(public.corrida_terminar('saturno', 1, 1500) ->> 'ganhou_moeda', 'false', 'duas corridas no mesmo minuto não contam');
select is((public.corrida_garagem() ->> 'pontos')::int, 1500, 'os pontos contam uma vez');
reset role;
select pg_temp.esperar_um_minuto();
set local role authenticated;
select is(public.corrida_terminar('cristais', 5, 500) ->> 'ganhou_moeda', 'false', 'fora do pódio não rende moedinha');
reset role;
select pg_temp.esperar_um_minuto();
set local role authenticated;
select is(public.corrida_terminar('cristais', 2, 800) ->> 'ganhou_moeda', 'true', 'segunda moedinha do dia');
reset role;
select pg_temp.esperar_um_minuto();
set local role authenticated;
select is(public.corrida_terminar('saturno', 3, 100) ->> 'ganhou_moeda', 'true', 'terceira moedinha do dia');
reset role;
select pg_temp.esperar_um_minuto();
set local role authenticated;
select is(public.corrida_terminar('asteroides', 1, 100) ->> 'ganhou_moeda', 'false', 'no máximo 3 por dia');
select is((public.corrida_garagem() -> 'medalhas' ->> 'saturno')::int, 1, 'guarda o melhor lugar da pista');
select throws_ok($$ select public.corrida_terminar('gelo', 1, 100) $$, '22023', null, 'pista trancada');
select throws_ok($$ select public.corrida_comprar('carro:hatch') $$, '22023', null, 'sem moedas não compra');
select throws_ok($$ select public.corrida_comprar('melhoria:ciano:curva:2') $$, '22023', null, 'não pula degrau');
select throws_ok($$ select public.corrida_comprar('melhoria:hatch:curva:1') $$, '22023', null, 'não melhora carro que não tem');
select throws_ok($$ select public.corrida_comprar('carro:foguete') $$, '22023', null, 'item inexistente');
select throws_ok($$ insert into public.corrida_compras (aluno_id, item, preco) values ('fd000000-0000-0000-0000-0000000000a1', 'carro:bigfoot', 1) $$, '42501', null, 'não grava direto');
reset role;
insert into public.moedas_eventos (aluno_id, quantidade, motivo, descricao) values ('fd000000-0000-0000-0000-0000000000a1', 100, 'professor', 'teste');
set local role authenticated;
select is((public.corrida_comprar('carro:hatch') ->> 'moedas')::int, 93, 'compra o carro e desconta da carteira');
select is((public.corrida_comprar('melhoria:hatch:curva:1') ->> 'moedas')::int, 83, 'melhoria desconta 10');
select throws_ok($$ select public.corrida_comprar('carro:hatch') $$, '22023', null, 'não compra duas vezes');
select throws_ok($$ select public.corrida_comprar('carro:bigfoot') $$, '22023', null, 'Bigfoot exige nível e ouros');
select is((public.meu_progresso() ->> 'moedas')::int, 83, 'a lojinha vê o mesmo saldo');

select * from finish();
rollback;
