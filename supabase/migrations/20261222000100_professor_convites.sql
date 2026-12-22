-- =============================================================================
-- Professor participante, etapa 2: quem está na escola agora
-- -----------------------------------------------------------------------------
-- O professor vê no mapa só o apelido de quem está na escola. Para a lista
-- "Na escola agora", ele recebe também o nome e as turmas desses alunos
-- (o mesmo que já vê no painel). Só o professor chama; no máximo 60 ids.
-- Os convites ("Jogar comigo" e "Venha até aqui") passam pelo canal
-- "professor" do Realtime e não são gravados.
-- =============================================================================

create or replace function public.alunos_na_escola(p_ids uuid[])
returns table (id uuid, nome text, apelido text, turmas text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_professor();
  if coalesce(array_length(p_ids, 1), 0) > 60 then
    raise exception 'No máximo 60 alunos por vez.' using errcode = '22023';
  end if;
  return query
    select p.id, p.nome, p.apelido,
      coalesce((
        select string_agg(distinct t.nome, ', ' order by t.nome)
        from public.matriculas m
        join public.turma_disciplinas td on td.id = m.turma_disciplina_id
        join public.turmas t on t.id = td.turma_id
        where m.aluno_id = p.id and m.status = 'aprovado'
      ), '')
    from public.perfis p
    where p.id = any (coalesce(p_ids, '{}'::uuid[])) and p.papel = 'aluno'
    order by p.nome;
end;
$$;

revoke all on function public.alunos_na_escola(uuid[]) from public, anon;
grant execute on function public.alunos_na_escola(uuid[]) to authenticated;

comment on function public.alunos_na_escola(uuid[]) is 'Nome e turmas dos alunos que o professor vê na escola virtual. Só o professor.';
