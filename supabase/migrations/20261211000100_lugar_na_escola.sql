-- =============================================================================
-- Último lugar de cada pessoa na escola virtual
-- -----------------------------------------------------------------------------
-- * Guarda onde a pessoa parou no mapa (andar, ponto, sentada ou em pé), para
--   ela voltar dali e para os colegas a verem "off" nesse lugar.
-- * Ninguém lê a tabela direto: cada um lê o próprio lugar por função, e a
--   lista de colegas "off" mostra só apelido, cores do boneco e lugar (nunca
--   nome ou e-mail), e só de quem esteve na escola nos últimos 30 dias.
-- * Só grava quem é professor ou aluno aprovado em alguma turma, e o banco
--   confere se o ponto está dentro do mapa (58 x 49 tiles de 16 px).
-- =============================================================================

create table public.lugares_escola (
  perfil_id uuid primary key references public.perfis (id) on delete cascade,
  andar text not null check (andar in ('terreo', 'superior')),
  x smallint not null check (x between 0 and 928),
  y smallint not null check (y between 0 and 784),
  direcao text not null check (direcao in ('baixo', 'cima', 'esquerda', 'direita')),
  sentado boolean not null default false,
  atualizado_em timestamptz not null default now()
);

comment on table public.lugares_escola is 'Último lugar de cada pessoa no mapa da escola virtual (para voltar dali e aparecer "off" aos colegas).';

alter table public.lugares_escola enable row level security;
revoke all on public.lugares_escola from anon, authenticated;
-- Sem política: a tabela só é lida e gravada pelas funções abaixo.

create index lugares_escola_recentes on public.lugares_escola (atualizado_em desc);

create or replace function public.salvar_lugar_escola(
  p_andar text, p_x integer, p_y integer, p_direcao text, p_sentado boolean
)
returns void
language plpgsql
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
    raise exception 'Você ainda não foi aprovado em uma turma.' using errcode = '42501';
  end if;
  if p_andar is null or p_andar not in ('terreo', 'superior')
     or p_x is null or p_x not between 0 and 928
     or p_y is null or p_y not between 0 and 784
     or p_direcao is null or p_direcao not in ('baixo', 'cima', 'esquerda', 'direita') then
    raise exception 'Lugar inválido.' using errcode = '22023';
  end if;
  insert into public.lugares_escola (perfil_id, andar, x, y, direcao, sentado)
  values (v_id, p_andar, p_x, p_y, p_direcao, coalesce(p_sentado, false))
  on conflict (perfil_id) do update
    set andar = excluded.andar, x = excluded.x, y = excluded.y, direcao = excluded.direcao,
        sentado = excluded.sentado, atualizado_em = now();
end;
$$;

-- O próprio lugar, para voltar de onde parou.
create or replace function public.meu_lugar_escola()
returns table (andar text, x integer, y integer, direcao text, sentado boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select l.andar, l.x::integer, l.y::integer, l.direcao, l.sentado
  from public.lugares_escola l
  where l.perfil_id = (select auth.uid());
$$;

-- Colegas "off": os 60 que estiveram na escola mais recentemente (até 30 dias),
-- sem quem pergunta. Só para professor ou aluno aprovado.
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
    select l.perfil_id,
      case when p.papel = 'professor' then coalesce(p.apelido, 'Professor') else coalesce(p.apelido, 'Astronauta') end,
      coalesce(a.escolhas, '{}'::jsonb),
      l.andar, l.x::integer, l.y::integer, l.direcao, l.sentado
    from public.lugares_escola l
    join public.perfis p on p.id = l.perfil_id
    left join public.avatares a on a.perfil_id = l.perfil_id
    where l.perfil_id <> v_id
      and l.atualizado_em > now() - interval '30 days'
      and (p.papel = 'professor'
           or exists (select 1 from public.matriculas m where m.aluno_id = l.perfil_id and m.status = 'aprovado'))
    order by l.atualizado_em desc
    limit 60;
end;
$$;

revoke all on function public.salvar_lugar_escola(text, integer, integer, text, boolean),
  public.meu_lugar_escola(), public.colegas_off_escola() from public, anon;
grant execute on function public.salvar_lugar_escola(text, integer, integer, text, boolean),
  public.meu_lugar_escola(), public.colegas_off_escola() to authenticated;
