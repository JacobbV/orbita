-- =============================================================================
-- Sala da turma (escola virtual): os colegas de uma disciplina
-- -----------------------------------------------------------------------------
-- * Devolve só apelido, boneco e patente dos alunos aprovados na disciplina
--   da turma. Nunca nome, e-mail, XP em número ou posição (não é ranking).
-- * Quem pergunta precisa estar aprovado naquela disciplina da turma, ou ser
--   o professor. A lista vem em ordem alfabética de apelido.
-- * Aluno sem apelido sorteado aparece como "Tripulante".
-- =============================================================================
create or replace function public.colegas_da_turma(p_turma_disciplina_id bigint)
returns table (apelido text, escolhas jsonb, patente text, eh_voce boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
begin
  if v_id is null then
    raise exception 'Entre na sua conta para ver a sala da turma.' using errcode = '42501';
  end if;
  if not (
    (select privado.eh_professor())
    or exists (
      select 1 from public.matriculas m
      where m.aluno_id = v_id and m.turma_disciplina_id = p_turma_disciplina_id and m.status = 'aprovado'
    )
  ) then
    raise exception 'Você só vê a sala da sua turma.' using errcode = '42501';
  end if;
  return query
    select coalesce(p.apelido, 'Tripulante'), a.escolhas,
      privado.patente_de(privado.xp_total(p.id)), p.id = v_id
    from public.matriculas m
    join public.perfis p on p.id = m.aluno_id
    left join public.avatares a on a.perfil_id = p.id
    where m.turma_disciplina_id = p_turma_disciplina_id
      and m.status = 'aprovado'
      and p.papel = 'aluno'
    order by coalesce(p.apelido, 'Tripulante'), p.id;
end;
$$;

revoke all on function public.colegas_da_turma(bigint) from public, anon;
grant execute on function public.colegas_da_turma(bigint) to authenticated;
