-- =============================================================================
-- Medalhas das outras linguagens do laboratório
-- -----------------------------------------------------------------------------
-- Série do vaga-lume (JavaScript), série do joão-de-barro (HTML e CSS) e a
-- medalha Poliglota (acertou nas três linguagens). As regras repetem as da
-- série da cobra (Python). privado.conferir_medalhas e
-- public.progresso_das_medalhas são recriadas com as medalhas novas; o resto
-- fica igual às migrations 20261122001500 e 20261128001600.
-- As medalhas que já existem não mudam.
-- =============================================================================

insert into public.medalhas (codigo, nome, descricao, ordem) values
  ('vaga-lume', 'Vaga-lume', 'Resolveu 3 exercícios em JavaScript.', 21),
  ('pote-de-vaga-lumes', 'Pote de Vaga-lumes', 'Resolveu exercícios em JavaScript em 5 dias diferentes.', 22),
  ('lanterna-viva', 'Lanterna Viva', 'Resolveu 15 exercícios em JavaScript.', 23),
  ('noite-de-vaga-lumes', 'Noite de Vaga-lumes', 'Acertou de primeira 3 exercícios difíceis em JavaScript.', 24),
  ('joao-de-barro', 'João-de-barro', 'Resolveu 3 exercícios em HTML e CSS.', 25),
  ('casa-de-barro', 'Casa de Barro', 'Resolveu exercícios em HTML e CSS em 5 dias diferentes.', 26),
  ('mestre-de-obras', 'Mestre de Obras', 'Resolveu 15 exercícios em HTML e CSS.', 27),
  ('casa-pintada', 'Casa Pintada', 'Acertou de primeira 3 exercícios difíceis em HTML e CSS.', 28),
  ('poliglota', 'Poliglota', 'Acertou exercícios em Python, JavaScript e HTML e CSS.', 29)
on conflict (codigo) do update set nome = excluded.nome, descricao = excluded.descricao, ordem = excluded.ordem;

create or replace function privado.conferir_medalhas(p_aluno_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_novas text[];
  v_colecao text[];
begin
  with
  -- Entregas que acertaram tudo e não foram recusadas na reconferência.
  certas as (
    select en.exercicio_id, en.tentativa, en.codigo, ex.linguagem, ex.dificuldade,
      (en.criado_em at time zone 'America/Fortaleza')::date as dia
    from public.entregas en
    join public.exercicios ex on ex.id = en.exercicio_id
    where en.aluno_id = p_aluno_id and en.testes_total > 0 and en.testes_certos = en.testes_total
      and en.situacao <> 'nao_confere'
  ),
  merecidas as (
    select 'primeira-aula' as codigo
    where exists (select 1 from public.xp_eventos where aluno_id = p_aluno_id and motivo = 'aula')
    union all
    select 'maratonista'
    where exists (select 1 from public.xp_eventos where aluno_id = p_aluno_id and motivo = 'sequencia')
    union all
    select 'destaque'
    where exists (select 1 from public.xp_eventos where aluno_id = p_aluno_id and motivo = 'professor')
    union all
    select 'unidade-completa'
    where exists (
      select 1
      from public.unidades u
      where exists (select 1 from public.aulas a where a.unidade_id = u.id)
        and not exists (
          select 1 from public.aulas a
          where a.unidade_id = u.id
            and not exists (
              select 1 from public.xp_eventos e
              where e.aluno_id = p_aluno_id and e.motivo = 'aula' and e.aula_id = a.id
            )
        )
    )
    union all
    select 'explorador'
    where (select count(distinct aula_id) from public.xp_eventos where aluno_id = p_aluno_id and motivo = 'aula') >= 10
    union all
    select 'incansavel'
    where exists (
      select 1 from public.xp_eventos
      where aluno_id = p_aluno_id and motivo = 'sequencia'
        and coalesce(substring(descricao from '^([0-9]+) dias'), '0')::integer >= 10
    )
    union all
    select 'disciplina-completa'
    where exists (
      select 1
      from public.disciplinas d
      where exists (select 1 from public.unidades u join public.aulas a on a.unidade_id = u.id where u.disciplina_id = d.id)
        and not exists (
          select 1 from public.unidades u
          join public.aulas a on a.unidade_id = u.id
          where u.disciplina_id = d.id
            and not exists (
              select 1 from public.xp_eventos e
              where e.aluno_id = p_aluno_id and e.motivo = 'aula' and e.aula_id = a.id
            )
        )
    )
    union all
    select 'estilista'
    where exists (select 1 from public.avatares where perfil_id = p_aluno_id)
    union all
    select 'primeiro-codigo'
    where exists (select 1 from certas)
    union all
    select 'nota-dez'
    where (select count(distinct exercicio_id) from certas where tentativa = 1) >= 5
    union all
    select 'cacador-de-bugs'
    where exists (select 1 from certas where tentativa >= 4)
    union all
    -- Laço em Python: for ou while como palavra (fora de comentários é o mais comum).
    select 'mestre-dos-lacos'
    where (select count(distinct exercicio_id) from certas where codigo ~ '\m(for|while)\M') >= 5
    union all
    select 'programador-de-bordo'
    where (select count(distinct exercicio_id) from certas) >= 10
    union all
    -- Série da cobra: exercícios em Python.
    select 'cobrinha'
    where (select count(distinct exercicio_id) from certas where linguagem = 'python') >= 3
    union all
    select 'ninho-de-cobras'
    where (select count(distinct dia) from certas where linguagem = 'python') >= 5
    union all
    select 'cobra-criada'
    where (select count(distinct exercicio_id) from certas where linguagem = 'python') >= 15
    union all
    select 'encantador-de-serpentes'
    where (
      select count(distinct exercicio_id) from certas where linguagem = 'python' and dificuldade = 3 and tentativa = 1
    ) >= 3
    union all
    -- Série do vaga-lume: exercícios em JavaScript.
    select 'vaga-lume'
    where (select count(distinct exercicio_id) from certas where linguagem = 'javascript') >= 3
    union all
    select 'pote-de-vaga-lumes'
    where (select count(distinct dia) from certas where linguagem = 'javascript') >= 5
    union all
    select 'lanterna-viva'
    where (select count(distinct exercicio_id) from certas where linguagem = 'javascript') >= 15
    union all
    select 'noite-de-vaga-lumes'
    where (
      select count(distinct exercicio_id) from certas where linguagem = 'javascript' and dificuldade = 3 and tentativa = 1
    ) >= 3
    -- Série do joão-de-barro: exercícios em HTML e CSS.
    union all
    select 'joao-de-barro'
    where (select count(distinct exercicio_id) from certas where linguagem = 'html') >= 3
    union all
    select 'casa-de-barro'
    where (select count(distinct dia) from certas where linguagem = 'html') >= 5
    union all
    select 'mestre-de-obras'
    where (select count(distinct exercicio_id) from certas where linguagem = 'html') >= 15
    union all
    select 'casa-pintada'
    where (
      select count(distinct exercicio_id) from certas where linguagem = 'html' and dificuldade = 3 and tentativa = 1
    ) >= 3
    -- Poliglota: acertou exercícios nas três linguagens.
    union all
    select 'poliglota'
    where (select count(distinct linguagem) from certas) >= 3
    union all
    select 'destaque-triplo'
    where (
      select count(distinct (criado_em at time zone 'America/Fortaleza')::date)
      from public.xp_eventos where aluno_id = p_aluno_id and motivo = 'professor'
    ) >= 3
    union all
    select 'estrela-em-ascensao'
    where privado.xp_total(p_aluno_id) >= 500
  ),
  inseridas as (
    insert into public.medalhas_ganhas (aluno_id, medalha)
    select p_aluno_id, codigo from merecidas
    on conflict do nothing
    returning medalha
  )
  select coalesce(array_agg(medalha), '{}') into v_novas from inseridas;

  -- Colecionador: conta depois das outras, para valer na mesma hora.
  insert into public.medalhas_ganhas (aluno_id, medalha)
  select p_aluno_id, 'colecionador'
  where (select count(*) from public.medalhas_ganhas where aluno_id = p_aluno_id and medalha <> 'colecionador') >= 8
  on conflict do nothing
  returning array[medalha] into v_colecao;

  return v_novas || coalesce(v_colecao, '{}');
end;
$$;

revoke all on function privado.conferir_medalhas(uuid) from public;

create or replace function public.progresso_das_medalhas()
returns table (medalha text, atual integer, meta integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
begin
  if v_id is null then
    return;
  end if;

  return query
  with certas as (
    select en.exercicio_id, en.tentativa, en.codigo, ex.linguagem, ex.dificuldade,
      (en.criado_em at time zone 'America/Fortaleza')::date as dia
    from public.entregas en
    join public.exercicios ex on ex.id = en.exercicio_id
    where en.aluno_id = v_id and en.testes_total > 0 and en.testes_certos = en.testes_total
      and en.situacao <> 'nao_confere'
  ),
  contas (medalha, atual, meta) as (
    select 'explorador', (select count(distinct aula_id) from public.xp_eventos where aluno_id = v_id and motivo = 'aula')::integer, 10
    union all
    select 'nota-dez', (select count(distinct exercicio_id) from certas where tentativa = 1)::integer, 5
    union all
    select 'mestre-dos-lacos', (select count(distinct exercicio_id) from certas where codigo ~ '\m(for|while)\M')::integer, 5
    union all
    select 'programador-de-bordo', (select count(distinct exercicio_id) from certas)::integer, 10
    union all
    select 'cobrinha', (select count(distinct exercicio_id) from certas where linguagem = 'python')::integer, 3
    union all
    select 'ninho-de-cobras', (select count(distinct dia) from certas where linguagem = 'python')::integer, 5
    union all
    select 'cobra-criada', (select count(distinct exercicio_id) from certas where linguagem = 'python')::integer, 15
    union all
    select 'encantador-de-serpentes',
      (select count(distinct exercicio_id) from certas where linguagem = 'python' and dificuldade = 3 and tentativa = 1)::integer, 3
    union all
    select 'vaga-lume', (select count(distinct exercicio_id) from certas where linguagem = 'javascript')::integer, 3
    union all
    select 'pote-de-vaga-lumes', (select count(distinct dia) from certas where linguagem = 'javascript')::integer, 5
    union all
    select 'lanterna-viva', (select count(distinct exercicio_id) from certas where linguagem = 'javascript')::integer, 15
    union all
    select 'noite-de-vaga-lumes',
      (select count(distinct exercicio_id) from certas where linguagem = 'javascript' and dificuldade = 3 and tentativa = 1)::integer, 3
    union all
    select 'joao-de-barro', (select count(distinct exercicio_id) from certas where linguagem = 'html')::integer, 3
    union all
    select 'casa-de-barro', (select count(distinct dia) from certas where linguagem = 'html')::integer, 5
    union all
    select 'mestre-de-obras', (select count(distinct exercicio_id) from certas where linguagem = 'html')::integer, 15
    union all
    select 'casa-pintada',
      (select count(distinct exercicio_id) from certas where linguagem = 'html' and dificuldade = 3 and tentativa = 1)::integer, 3
    union all
    select 'poliglota', (select count(distinct linguagem) from certas)::integer, 3
    union all
    select 'destaque-triplo',
      (select count(distinct (criado_em at time zone 'America/Fortaleza')::date)
       from public.xp_eventos where aluno_id = v_id and motivo = 'professor')::integer, 3
    union all
    select 'estrela-em-ascensao', least(privado.xp_total(v_id), 500)::integer, 500
    union all
    select 'colecionador',
      (select count(*) from public.medalhas_ganhas mg where mg.aluno_id = v_id and mg.medalha <> 'colecionador')::integer, 8
  )
  select c.medalha, least(c.atual, c.meta), c.meta from contas c;
end;
$$;

revoke all on function public.progresso_das_medalhas() from public, anon;
grant execute on function public.progresso_das_medalhas() to authenticated;
