-- =============================================================================
-- Chefe da unidade (etapa C2): medalha "Chefe Derrotado"
-- -----------------------------------------------------------------------------
-- * Medalha nova, no formato de escudo das especiais. As medalhas que já
--   existem não mudam.
-- * Quem tem uma derrota de chefe valendo (a confirmar ou confirmada) ganha a
--   medalha. Se a reconferência retirar a única derrota, a medalha sai junto.
-- * privado.sincronizar_chefe passa a cuidar da medalha; a regra da derrota é
--   a mesma da migration 20261211002000 (agora em sincronizar_chefe_sem_medalha).
-- =============================================================================

insert into public.medalhas (codigo, nome, descricao, ordem) values
  ('chefe-derrotado', 'Chefe Derrotado', 'Venceu o desafio do chefe de uma unidade.', 30)
on conflict (codigo) do update set nome = excluded.nome, descricao = excluded.descricao, ordem = excluded.ordem;

create or replace function privado.sincronizar_chefe_sem_medalha(p_chefe_id bigint, p_aluno_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chefe public.chefes%rowtype;
  v_aula bigint;
  v_venceu boolean;
  v_confirmada boolean;
  v_derrota public.chefes_derrotados%rowtype;
  v_xp bigint;
begin
  select * into v_chefe from public.chefes where id = p_chefe_id;
  if v_chefe.id is null or v_chefe.exercicio_id is null then
    return;
  end if;

  -- Só conta com o chefe ligado numa turma em que o aluno está aprovado.
  if not exists (
    select 1
    from public.chefes_liberados cl
    join public.matriculas m on m.turma_disciplina_id = cl.turma_disciplina_id
    where cl.chefe_id = p_chefe_id and m.aluno_id = p_aluno_id and m.status = 'aprovado'
  ) then
    return;
  end if;

  select
    coalesce(bool_or(situacao <> 'nao_confere'), false),
    coalesce(bool_or(situacao = 'confirmada'), false)
  into v_venceu, v_confirmada
  from public.entregas
  where exercicio_id = v_chefe.exercicio_id and aluno_id = p_aluno_id
    and testes_total > 0 and testes_certos = testes_total;

  select * into v_derrota from public.chefes_derrotados where chefe_id = p_chefe_id and aluno_id = p_aluno_id;

  if v_derrota.chefe_id is null then
    if not v_venceu then
      return;
    end if;
    select aula_id into v_aula from public.exercicios where id = v_chefe.exercicio_id;
    insert into public.xp_eventos (aluno_id, quantidade, motivo, descricao, exercicio_id, aula_id, situacao)
    values (p_aluno_id, 100, 'chefe', 'Derrotou ' || v_chefe.nome, v_chefe.exercicio_id, v_aula,
            case when v_confirmada then 'confirmado' else 'a_confirmar' end)
    returning id into v_xp;
    insert into public.chefes_derrotados (chefe_id, aluno_id, exercicio_id, situacao, xp_evento_id)
    values (p_chefe_id, p_aluno_id, v_chefe.exercicio_id,
            case when v_confirmada then 'confirmada' else 'a_confirmar' end, v_xp);
    return;
  end if;

  -- Já tem registro: a derrota segue o estado das entregas do exercício com que venceu.
  if v_derrota.exercicio_id is distinct from v_chefe.exercicio_id and v_derrota.situacao <> 'retirada' then
    return;
  end if;

  update public.chefes_derrotados
  set situacao = case when v_confirmada then 'confirmada' when v_venceu then 'a_confirmar' else 'retirada' end,
      exercicio_id = v_chefe.exercicio_id,
      derrotado_em = case when situacao = 'retirada' and v_venceu then now() else derrotado_em end
  where chefe_id = p_chefe_id and aluno_id = p_aluno_id;

  update public.xp_eventos
  set situacao = case when v_confirmada then 'confirmado' when v_venceu then 'a_confirmar' else 'retirado' end
  where id = v_derrota.xp_evento_id;
end;
$$;

revoke all on function privado.sincronizar_chefe_sem_medalha(bigint, uuid) from public;

create or replace function privado.sincronizar_chefe(p_chefe_id bigint, p_aluno_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.sincronizar_chefe_sem_medalha(p_chefe_id, p_aluno_id);

  if exists (select 1 from public.chefes_derrotados where aluno_id = p_aluno_id and situacao <> 'retirada') then
    insert into public.medalhas_ganhas (aluno_id, medalha)
    values (p_aluno_id, 'chefe-derrotado')
    on conflict do nothing;
  else
    delete from public.medalhas_ganhas where aluno_id = p_aluno_id and medalha = 'chefe-derrotado';
  end if;
end;
$$;

revoke all on function privado.sincronizar_chefe(bigint, uuid) from public;
