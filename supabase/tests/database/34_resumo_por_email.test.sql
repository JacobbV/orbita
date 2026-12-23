-- Professor participante, etapa 4: resumo por e-mail. Nomes inventados.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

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

-- 10h de Brasília num dia fixo; os recados foram escritos 2 horas antes.
create function pg_temp.dez_horas() returns timestamptz language sql as $$ select '2026-12-23 10:00:00-03'::timestamptz $$;
grant execute on function pg_temp.dez_horas() to service_role;

select pg_temp.criar_conta('ea000000-0000-0000-0000-00000000000f', 'docente.mail@academico.ifpb.edu.br', jsonb_build_object('nome', 'Prof. Email'));
update public.perfis set papel = 'professor' where id = 'ea000000-0000-0000-0000-00000000000f';
select pg_temp.criar_conta('ea000000-0000-0000-0000-0000000000a1', 'vega.mail@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Vega Email', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text, 'quem_e_voce', 'Vega Email, 1º INFO M, manhã'));
select pg_temp.criar_conta('ea000000-0000-0000-0000-0000000000a2', 'lira.mail@academico.ifpb.edu.br',
  jsonb_build_object('nome', 'Lira Email', 'turma_disciplina_id', pg_temp.oferta('1º INFO M', 'ALG')::text, 'quem_e_voce', 'Lira Email, 1º INFO M, manhã'));
update public.matriculas set status = 'aprovado' where aluno_id in ('ea000000-0000-0000-0000-0000000000a1', 'ea000000-0000-0000-0000-0000000000a2');

insert into public.mensagens_do_professor (professor_id, aluno_id, texto, criado_em) values
  ('ea000000-0000-0000-0000-00000000000f', 'ea000000-0000-0000-0000-0000000000a1', 'Recado 1', pg_temp.dez_horas() - interval '2 hours'),
  ('ea000000-0000-0000-0000-00000000000f', 'ea000000-0000-0000-0000-0000000000a1', 'Recado 2', pg_temp.dez_horas() - interval '90 minutes'),
  ('ea000000-0000-0000-0000-00000000000f', 'ea000000-0000-0000-0000-0000000000a1', 'Recado novinho', pg_temp.dez_horas() - interval '10 minutes'),
  ('ea000000-0000-0000-0000-00000000000f', 'ea000000-0000-0000-0000-0000000000a2', 'Recado da Lira', pg_temp.dez_horas() - interval '2 hours');

-- Aluno: desliga e liga
set local role authenticated;
select pg_temp.entrar('ea000000-0000-0000-0000-0000000000a2');
select is(public.avisos_por_email(), true, 'o e-mail de avisos começa ligado');
select public.mudar_avisos_por_email(false);
select is(public.avisos_por_email(), false, 'o aluno desliga');
select throws_ok($$ select * from public.resumos_para_enviar() $$, '42501', null, 'o site não chama a lista de envio');
select throws_ok($$ select public.registrar_resumo_enviado('ea000000-0000-0000-0000-0000000000a2', 1) $$, '42501', null, 'nem registra envio');
select throws_ok($$ select count(*) from public.emails_de_aviso $$, '42501', null, 'o aluno não lê os envios');

-- Servidor
reset role;
set local role service_role;
select is((select count(*)::int from public.resumos_para_enviar(pg_temp.dez_horas()) where email like '%.mail@%'), 1, 'só quem não desligou');
select is((select quantos from public.resumos_para_enviar(pg_temp.dez_horas()) where email = 'vega.mail@academico.ifpb.edu.br'), 2, 'conta só os não lidos há mais de 1 hora');
select is((select count(*)::int from public.resumos_para_enviar('2026-12-23 07:30:00-03') where email like '%.mail@%'), 0, 'antes das 8h não manda');
select is((select count(*)::int from public.resumos_para_enviar('2026-12-23 20:05:00-03') where email like '%.mail@%'), 0, 'depois das 20h não manda');
select lives_ok($$ select public.registrar_resumo_enviado('ea000000-0000-0000-0000-0000000000a1', 2, pg_temp.dez_horas()) $$, 'registra o envio');
select is((select count(*)::int from public.resumos_para_enviar(pg_temp.dez_horas() + interval '3 hours') where email like '%.mail@%'), 0, 'no mesmo dia não manda de novo');
select is((select count(*)::int from public.resumos_para_enviar(pg_temp.dez_horas() + interval '1 day') where email = 'vega.mail@academico.ifpb.edu.br'), 1, 'no dia seguinte, só o recado que ainda não foi avisado');
select is((select quantos from public.resumos_para_enviar(pg_temp.dez_horas() + interval '1 day') where email = 'vega.mail@academico.ifpb.edu.br'), 1, 'que é 1');

-- Teto de 60 por dia no total
insert into public.emails_de_aviso (aluno_id, quantos, enviado_em)
select 'ea000000-0000-0000-0000-0000000000a2', 1, pg_temp.dez_horas() + interval '1 day' from generate_series(1, 60);
select is((select count(*)::int from public.resumos_para_enviar(pg_temp.dez_horas() + interval '1 day 1 hour')), 0, 'com 60 envios no dia, para');

select * from finish();
rollback;
