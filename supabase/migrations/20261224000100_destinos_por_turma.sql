-- Escrever para os alunos: filtro por turma.
-- destinos_dos_recados passa a dizer as turmas de cada destino, para o painel
-- escolher primeiro a turma e depois "todos" ou um aluno dela.
-- Muda o tipo de retorno, então a função é recriada.
drop function if exists public.destinos_dos_recados();

create function public.destinos_dos_recados()
returns table (tipo text, id text, rotulo text, detalhe text, turmas text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_professor();
  return query
    select 'turma'::text, t.id::text, t.nome,
      count(distinct m.aluno_id)::text || case when count(distinct m.aluno_id) = 1 then ' aluno' else ' alunos' end,
      array[t.id::text]
    from public.turmas t
    join public.turma_disciplinas td on td.turma_id = t.id
    join public.matriculas m on m.turma_disciplina_id = td.id and m.status = 'aprovado'
    join public.perfis p on p.id = m.aluno_id and p.papel = 'aluno'
    where t.ativa
    group by t.id, t.nome
    union all
    select 'aluno'::text, p.id::text, p.nome,
      coalesce(p.apelido || ' · ', '') || string_agg(distinct t.nome, ', ' order by t.nome),
      array_agg(distinct t.id::text)
    from public.perfis p
    join public.matriculas m on m.aluno_id = p.id and m.status = 'aprovado'
    join public.turma_disciplinas td on td.id = m.turma_disciplina_id
    join public.turmas t on t.id = td.turma_id
    where p.papel = 'aluno'
    group by p.id, p.nome, p.apelido
    order by 1 desc, 3;
end;
$$;

revoke all on function public.destinos_dos_recados() from public, anon;
grant execute on function public.destinos_dos_recados() to authenticated;
