-- =============================================================================
-- Professor participante na escola e nos jogos (etapa 1)
-- -----------------------------------------------------------------------------
-- * Canal privado "professor" do Realtime: todos os logados ouvem, mas só o
--   professor fala. O boneco do professor, a aula ao vivo e os desafios do
--   professor nos jogos passam por ele. Assim o selo de professor não pode ser
--   imitado por um aluno: quem fala nesse canal é sempre o professor.
-- * ids_dos_professores(): o aluno aprovado descobre quais contas são de professor,
--   para mostrar o selo nas mensagens do chat e ignorar cópias falsas nos
--   canais abertos. Devolve só o id (nada de nome ou e-mail).
-- * No chat, o professor aparece com o nome de exibição dele (ex.: "Prof. Jacó"),
--   não com o apelido sorteado.
-- =============================================================================

create policy "professor: logados ouvem" on realtime.messages
  for select to authenticated
  using ((select realtime.topic()) = 'professor');

create policy "professor: só o professor fala" on realtime.messages
  for insert to authenticated
  with check ((select realtime.topic()) = 'professor' and (select privado.eh_professor()));

create or replace function public.ids_dos_professores()
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (
    (select privado.eh_professor())
    or exists (select 1 from public.matriculas where aluno_id = (select auth.uid()) and status = 'aprovado')
  ) then
    return;
  end if;
  return query select p.id from public.perfis p where p.papel = 'professor';
end;
$$;

revoke all on function public.ids_dos_professores() from public, anon;
grant execute on function public.ids_dos_professores() to authenticated;

comment on function public.ids_dos_professores() is 'Ids das contas de professor, para o selo na escola e nos jogos. Só para professores e alunos aprovados.';

create or replace function privado.apelido_no_chat(p_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when p.papel = 'professor' then coalesce(nullif(btrim(p.nome), ''), 'Professor')
              else coalesce(p.apelido, 'Astronauta') end
  from public.perfis p where p.id = p_id;
$$;

-- O professor não fica "off" no mapa: quando ele sai, o boneco dele some.
-- Assim o aviso "o professor está na escola" vale só para quando ele está mesmo lá.
create or replace function public.colegas_off_escola()
returns table (id uuid, apelido text, escolhas jsonb, andar text, x integer, y integer, direcao text, sentado boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
begin
  if v_id is null then
    raise exception 'Entre na sua conta para continuar.' using errcode = '42501';
  end if;
  if not (privado.eh_professor()
          or exists (select 1 from public.matriculas where aluno_id = v_id and status = 'aprovado')) then
    return;
  end if;
  return query
    select l.perfil_id, coalesce(p.apelido, 'Astronauta'), coalesce(a.escolhas, '{}'::jsonb),
      l.andar, l.x::integer, l.y::integer, l.direcao, l.sentado
    from public.lugares_escola l
    join public.perfis p on p.id = l.perfil_id
    left join public.avatares a on a.perfil_id = l.perfil_id
    where l.perfil_id <> v_id
      and l.atualizado_em > now() - interval '30 days'
      and p.papel = 'aluno'
      and exists (select 1 from public.matriculas m where m.aluno_id = l.perfil_id and m.status = 'aprovado')
    order by l.atualizado_em desc
    limit 60;
end;
$$;
