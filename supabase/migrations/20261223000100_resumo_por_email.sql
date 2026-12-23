-- =============================================================================
-- Professor participante, etapa 4: resumo dos avisos por e-mail
-- -----------------------------------------------------------------------------
-- * Só recado ou aviso do professor que o aluno não leu no site há 1 hora.
-- * No máximo 1 e-mail por aluno por dia, só entre 8h e 20h (horário de
--   Brasília), e no máximo 60 por dia no total: a conta do Gmail é a mesma
--   dos e-mails de cadastro e não pode esgotar.
-- * O e-mail não leva o texto do recado, só quantos avisos novos há.
-- * O aluno pode desligar (perfis.avisos_por_email).
-- * Quem escolhe e registra os envios é a função do servidor, com a chave de
--   serviço; o site nunca chama estas funções.
-- =============================================================================

alter table public.perfis add column avisos_por_email boolean not null default true;

comment on column public.perfis.avisos_por_email is
  'Se o aluno quer receber por e-mail o resumo diário dos avisos do professor.';

-- Hora em que o recado entrou num resumo por e-mail: o mesmo recado não vira 2 e-mails.
alter table public.mensagens_do_professor add column resumo_em timestamptz;

create table public.emails_de_aviso (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references public.perfis (id) on delete cascade,
  quantos integer not null check (quantos > 0),
  enviado_em timestamptz not null default now()
);

create index emails_de_aviso_aluno_idx on public.emails_de_aviso (aluno_id, enviado_em desc);
create index emails_de_aviso_dia_idx on public.emails_de_aviso (enviado_em desc);

comment on table public.emails_de_aviso is 'Resumos de avisos enviados por e-mail (sem o texto). Só o servidor lê e escreve.';

alter table public.emails_de_aviso enable row level security;
revoke all on public.emails_de_aviso from anon, authenticated;

-- Dia de Brasília de um instante (o teto e o "1 por dia" contam por ele).
create or replace function privado.dia_em_brasilia(p timestamptz)
returns date
language sql
immutable
set search_path = ''
as $$
  select (p at time zone 'America/Sao_Paulo')::date;
$$;

-- -----------------------------------------------------------------------------
-- Aluno: ligar e desligar
-- -----------------------------------------------------------------------------
create or replace function public.avisos_por_email()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select avisos_por_email from public.perfis where id = (select auth.uid())), false);
$$;

create or replace function public.mudar_avisos_por_email(p_ligado boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Entre na sua conta para continuar.' using errcode = '42501';
  end if;
  update public.perfis set avisos_por_email = coalesce(p_ligado, true) where id = (select auth.uid());
end;
$$;

-- -----------------------------------------------------------------------------
-- Servidor: quem recebe agora e registro do envio
-- -----------------------------------------------------------------------------
create or replace function public.resumos_para_enviar(p_agora timestamptz default now())
returns table (aluno_id uuid, email text, quantos integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hora integer := extract(hour from p_agora at time zone 'America/Sao_Paulo');
  v_hoje date := privado.dia_em_brasilia(p_agora);
  v_sobram integer;
begin
  if v_hora < 8 or v_hora >= 20 then
    return;
  end if;
  v_sobram := 60 - (select count(*) from public.emails_de_aviso e where privado.dia_em_brasilia(e.enviado_em) = v_hoje);
  if v_sobram <= 0 then
    return;
  end if;
  return query
    select p.id, p.email, count(*)::integer
    from public.mensagens_do_professor m
    join public.perfis p on p.id = m.aluno_id
    where m.lida_em is null
      and m.criado_em <= p_agora - interval '1 hour'
      and p.papel = 'aluno'
      and p.avisos_por_email
      and not exists (
        select 1 from public.emails_de_aviso e
        where e.aluno_id = p.id and privado.dia_em_brasilia(e.enviado_em) = v_hoje
      )
      and m.resumo_em is null
    group by p.id, p.email
    order by min(m.criado_em)
    limit v_sobram;
end;
$$;

create or replace function public.registrar_resumo_enviado(p_aluno uuid, p_quantos integer, p_agora timestamptz default now())
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.emails_de_aviso (aluno_id, quantos, enviado_em) values (p_aluno, p_quantos, p_agora);
  update public.mensagens_do_professor set resumo_em = p_agora
  where aluno_id = p_aluno and lida_em is null and resumo_em is null and criado_em <= p_agora - interval '1 hour';
end;
$$;

revoke all on function privado.dia_em_brasilia(timestamptz) from public;
grant execute on function privado.dia_em_brasilia(timestamptz) to service_role;
revoke all on function public.avisos_por_email(), public.mudar_avisos_por_email(boolean) from public, anon;
grant execute on function public.avisos_por_email(), public.mudar_avisos_por_email(boolean) to authenticated;
revoke all on function public.resumos_para_enviar(timestamptz), public.registrar_resumo_enviado(uuid, integer, timestamptz)
  from public, anon, authenticated;
grant execute on function public.resumos_para_enviar(timestamptz), public.registrar_resumo_enviado(uuid, integer, timestamptz)
  to service_role;
