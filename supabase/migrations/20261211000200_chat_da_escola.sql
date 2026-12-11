-- =============================================================================
-- Chat geral da escola virtual (todas as turmas)
-- -----------------------------------------------------------------------------
-- * Só professor e alunos aprovados falam e leem. Na tela aparece só o apelido;
--   o professor vê também o nome de quem escreveu.
-- * O banco confere cada mensagem antes de gravar: até 200 caracteres, uma a
--   cada 3 segundos, sem palavrões e sem dados pessoais (telefone, e-mail,
--   links e @ de redes sociais).
-- * Moderação: qualquer um denuncia; com 3 denúncias a mensagem some sozinha.
--   O professor apaga mensagens, silencia um aluno por um tempo e liga ou
--   desliga o chat.
-- * Histórico curto: só as últimas 50 mensagens, por até 7 dias.
-- * A mensagem aprovada é enviada pelo próprio banco no canal privado
--   "escola-chat" do Realtime, só de escuta: ninguém tem permissão de enviar
--   nele, então nenhum texto chega aos colegas sem passar pela conferência.
-- =============================================================================

create table public.chat_escola_mensagens (
  id bigint generated always as identity primary key,
  autor_id uuid not null references public.perfis (id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 200),
  criada_em timestamptz not null default now(),
  apagada boolean not null default false
);
create index chat_escola_mensagens_autor on public.chat_escola_mensagens (autor_id, criada_em desc);

create table public.chat_escola_denuncias (
  mensagem_id bigint not null references public.chat_escola_mensagens (id) on delete cascade,
  denunciante_id uuid not null references public.perfis (id) on delete cascade,
  criada_em timestamptz not null default now(),
  primary key (mensagem_id, denunciante_id)
);

create table public.chat_escola_silenciados (
  perfil_id uuid primary key references public.perfis (id) on delete cascade,
  ate timestamptz not null
);

create table public.chat_escola_config (
  id boolean primary key default true check (id),
  ligado boolean not null default true
);
insert into public.chat_escola_config (id, ligado) values (true, true);

comment on table public.chat_escola_mensagens is 'Chat geral da escola virtual: últimas 50 mensagens, até 7 dias.';
comment on table public.chat_escola_denuncias is 'Denúncias de mensagens do chat da escola (3 denúncias escondem a mensagem).';
comment on table public.chat_escola_silenciados is 'Alunos silenciados pelo professor no chat da escola, até a data indicada.';
comment on table public.chat_escola_config is 'Chat da escola ligado ou desligado pelo professor (uma linha só).';

-- Palavras bloqueadas: "prefixo" pega a palavra e suas variações; "exata" só a palavra inteira.
create table privado.chat_palavras (
  palavra text primary key,
  tipo text not null check (tipo in ('prefixo', 'exata'))
);
insert into privado.chat_palavras (palavra, tipo) values
  ('porr', 'prefixo'), ('caralh', 'prefixo'), ('merd', 'prefixo'), ('put', 'prefixo'),
  ('fod', 'prefixo'), ('fud', 'prefixo'), ('bucet', 'prefixo'), ('viad', 'prefixo'),
  ('arromb', 'prefixo'), ('desgrac', 'prefixo'), ('bost', 'prefixo'), ('otari', 'prefixo'),
  ('imbecil', 'prefixo'), ('idiot', 'prefixo'), ('escrot', 'prefixo'), ('vagabund', 'prefixo'),
  ('retardad', 'prefixo'), ('punhet', 'prefixo'), ('xoxot', 'prefixo'), ('xerec', 'prefixo'),
  ('piroc', 'prefixo'), ('cacet', 'prefixo'), ('corno', 'prefixo'), ('babac', 'prefixo'),
  ('cuzao', 'prefixo'), ('cusao', 'prefixo'), ('boiol', 'prefixo'), ('sapatao', 'prefixo'),
  ('traveco', 'prefixo'), ('rapariga', 'prefixo'), ('quenga', 'prefixo'), ('prostitut', 'prefixo'),
  ('estupr', 'prefixo'), ('nazis', 'prefixo'), ('porno', 'prefixo'),
  ('cu', 'exata'), ('cus', 'exata'), ('fdp', 'exata'), ('pqp', 'exata'), ('vsf', 'exata'),
  ('tnc', 'exata'), ('vtnc', 'exata'), ('krl', 'exata'), ('crl', 'exata'), ('prr', 'exata'),
  ('kct', 'exata'), ('mlk safad', 'exata'), ('safado', 'exata'), ('safada', 'exata'),
  ('pau no', 'exata'), ('xota', 'exata'), ('bct', 'exata');

alter table public.chat_escola_mensagens enable row level security;
alter table public.chat_escola_denuncias enable row level security;
alter table public.chat_escola_silenciados enable row level security;
alter table public.chat_escola_config enable row level security;
alter table privado.chat_palavras enable row level security;
revoke all on public.chat_escola_mensagens, public.chat_escola_denuncias, public.chat_escola_silenciados,
  public.chat_escola_config from anon, authenticated;
revoke all on privado.chat_palavras from public, anon, authenticated;
-- Sem políticas: tudo passa pelas funções abaixo.

-- -----------------------------------------------------------------------------
-- Funções de apoio
-- -----------------------------------------------------------------------------
create or replace function privado.pode_usar_chat(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_id is not null and (
    exists (select 1 from public.perfis where id = p_id and papel = 'professor')
    or exists (select 1 from public.matriculas where aluno_id = p_id and status = 'aprovado')
  );
$$;

create or replace function privado.apelido_no_chat(p_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when p.papel = 'professor' then coalesce(p.apelido, 'Professor')
              else coalesce(p.apelido, 'Astronauta') end
  from public.perfis p where p.id = p_id;
$$;

-- Motivo para recusar a mensagem, ou null se ela pode passar.
create or replace function privado.motivo_bloqueio_chat(p_texto text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_baixo text := lower(coalesce(p_texto, ''));
  v_limpo text;
  v_palavras text[];
begin
  -- Dados pessoais e contato fora da escola.
  if v_baixo ~ '(https?://|www\.|[a-z0-9-]+\.(com|net|org|br|io|gg|me|tv|xyz|app|link|ly|site|online)(\M|/))'
     or v_baixo ~ '[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+'
     or v_baixo ~ '(^|[^a-z0-9])@[a-z0-9_.]{2,}'
     or regexp_replace(v_baixo, '[[:space:]().+-]', '', 'g') ~ '[0-9]{8,}' then
    return 'Por segurança, não mande telefone, e-mail, links ou @ de redes sociais.';
  end if;
  -- Palavrões: tira acentos, troca números por letras (p0rr4), junta letras repetidas (porrrra).
  v_limpo := translate(v_baixo, 'áàâãäéèêëíìîïóòôõöúùûüçñ013457@$', 'aaaaaeeeeiiiiooooouuuucnoieastas');
  v_limpo := regexp_replace(v_limpo, '[^a-z ]', ' ', 'g');
  v_limpo := regexp_replace(v_limpo, '([a-z])\1+', '\1', 'g');
  v_limpo := regexp_replace(v_limpo, ' +', ' ', 'g');
  v_palavras := regexp_split_to_array(trim(v_limpo), ' ');
  if exists (
    select 1 from privado.chat_palavras b, unnest(v_palavras) w
    where (b.tipo = 'prefixo' and w like regexp_replace(b.palavra, '([a-z])\1+', '\1', 'g') || '%')
       or (b.tipo = 'exata' and position(' ' || b.palavra || ' ' in ' ' || trim(v_limpo) || ' ') > 0)
  ) then
    return 'Sem palavrões, por favor. A escola é de todos.';
  end if;
  return null;
end;
$$;

create or replace function privado.avisar_chat(p_evento text, p_dados jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send(p_dados, p_evento, 'escola-chat', true);
exception when others then
  -- Sem Realtime (testes locais), o chat funciona do mesmo jeito ao recarregar.
  null;
end;
$$;

revoke all on function privado.pode_usar_chat(uuid), privado.apelido_no_chat(uuid),
  privado.motivo_bloqueio_chat(text), privado.avisar_chat(text, jsonb) from public, anon, authenticated;

-- Para a política do Realtime: quem pergunta pode ouvir o chat?
create or replace function privado.posso_usar_chat()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.pode_usar_chat((select auth.uid()));
$$;
revoke all on function privado.posso_usar_chat() from public, anon;
grant execute on function privado.posso_usar_chat() to authenticated;

-- Canal "escola-chat": professor e alunos aprovados só ouvem. Não há política
-- de envio: só o banco (realtime.send) publica nele.
create policy "chat da escola: aprovados ouvem" on realtime.messages
  for select to authenticated
  using ((select realtime.topic()) = 'escola-chat' and (select privado.posso_usar_chat()));

-- -----------------------------------------------------------------------------
-- Enviar e ler
-- -----------------------------------------------------------------------------
create or replace function public.enviar_mensagem_escola(p_texto text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
  v_texto text := regexp_replace(trim(coalesce(p_texto, '')), '[[:space:]]+', ' ', 'g');
  v_professor boolean := privado.eh_professor();
  v_motivo text;
  v_msg public.chat_escola_mensagens;
begin
  if v_id is null then
    raise exception 'Entre na sua conta para continuar.' using errcode = '42501';
  end if;
  if not privado.pode_usar_chat(v_id) then
    raise exception 'Você ainda não foi aprovado em uma turma.' using errcode = '42501';
  end if;
  if not v_professor and not (select ligado from public.chat_escola_config) then
    raise exception 'O chat geral está desligado agora.' using errcode = '42501';
  end if;
  if exists (select 1 from public.chat_escola_silenciados where perfil_id = v_id and ate > now()) then
    raise exception 'Você está sem poder falar no chat por um tempo.' using errcode = '42501';
  end if;
  if char_length(v_texto) = 0 or char_length(v_texto) > 200 then
    raise exception 'Escreva de 1 a 200 caracteres.' using errcode = '22023';
  end if;
  if exists (select 1 from public.chat_escola_mensagens
             where autor_id = v_id and criada_em > now() - interval '3 seconds') then
    raise exception 'Calma: uma mensagem a cada 3 segundos.' using errcode = '54000';
  end if;
  v_motivo := privado.motivo_bloqueio_chat(v_texto);
  if v_motivo is not null then
    raise exception '%', v_motivo using errcode = '22023';
  end if;

  insert into public.chat_escola_mensagens (autor_id, texto) values (v_id, v_texto) returning * into v_msg;

  -- Histórico curto: 7 dias e as últimas 50.
  delete from public.chat_escola_mensagens
  where criada_em < now() - interval '7 days'
     or id <= (select id from public.chat_escola_mensagens order by id desc offset 50 limit 1);

  perform privado.avisar_chat('chat', jsonb_build_object(
    'id', v_msg.id, 'autor', v_id, 'apelido', privado.apelido_no_chat(v_id),
    'texto', v_msg.texto, 'criada_em', v_msg.criada_em));
  return v_msg.id;
end;
$$;

-- Últimas mensagens. O professor vê também o nome de quem escreveu e as denúncias.
create or replace function public.chat_escola()
returns table (id bigint, autor_id uuid, apelido text, texto text, criada_em timestamptz, minha boolean, nome text, denuncias integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
  v_professor boolean := privado.eh_professor();
begin
  if not privado.pode_usar_chat(v_id) then
    return;
  end if;
  return query
    select m.id, m.autor_id, privado.apelido_no_chat(m.autor_id), m.texto, m.criada_em, m.autor_id = v_id,
      case when v_professor then p.nome end,
      case when v_professor then (select count(*)::integer from public.chat_escola_denuncias d where d.mensagem_id = m.id) end
    from public.chat_escola_mensagens m
    join public.perfis p on p.id = m.autor_id
    where not m.apagada and m.criada_em > now() - interval '7 days'
    order by m.id desc
    limit 50;
end;
$$;

create or replace function public.estado_chat_escola()
returns table (ligado boolean, silenciado_ate timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.ligado,
    (select s.ate from public.chat_escola_silenciados s where s.perfil_id = (select auth.uid()) and s.ate > now())
  from public.chat_escola_config c
  where privado.pode_usar_chat((select auth.uid()));
$$;

-- -----------------------------------------------------------------------------
-- Moderação
-- -----------------------------------------------------------------------------
create or replace function public.denunciar_mensagem_escola(p_mensagem_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
begin
  if not privado.pode_usar_chat(v_id) then
    raise exception 'Você ainda não foi aprovado em uma turma.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.chat_escola_mensagens where id = p_mensagem_id and autor_id <> v_id) then
    raise exception 'Mensagem não encontrada.' using errcode = '22023';
  end if;
  insert into public.chat_escola_denuncias (mensagem_id, denunciante_id) values (p_mensagem_id, v_id)
  on conflict do nothing;
  if (select count(*) from public.chat_escola_denuncias where mensagem_id = p_mensagem_id) >= 3 then
    update public.chat_escola_mensagens set apagada = true where id = p_mensagem_id and not apagada;
    if found then
      perform privado.avisar_chat('chat-apagar', jsonb_build_object('id', p_mensagem_id));
    end if;
  end if;
end;
$$;

create or replace function public.apagar_mensagem_escola(p_mensagem_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not privado.eh_professor() then
    raise exception 'Só o professor apaga mensagens.' using errcode = '42501';
  end if;
  update public.chat_escola_mensagens set apagada = true where id = p_mensagem_id;
  perform privado.avisar_chat('chat-apagar', jsonb_build_object('id', p_mensagem_id));
end;
$$;

-- p_minutos = 0 tira o silêncio. No máximo 7 dias.
create or replace function public.silenciar_no_chat(p_perfil_id uuid, p_minutos integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not privado.eh_professor() then
    raise exception 'Só o professor silencia no chat.' using errcode = '42501';
  end if;
  if p_minutos is null or p_minutos < 0 or p_minutos > 10080 then
    raise exception 'Escolha de 0 a 10080 minutos.' using errcode = '22023';
  end if;
  if exists (select 1 from public.perfis where id = p_perfil_id and papel = 'professor') then
    raise exception 'Professor não é silenciado.' using errcode = '22023';
  end if;
  if p_minutos = 0 then
    delete from public.chat_escola_silenciados where perfil_id = p_perfil_id;
  else
    insert into public.chat_escola_silenciados (perfil_id, ate) values (p_perfil_id, now() + make_interval(mins => p_minutos))
    on conflict (perfil_id) do update set ate = excluded.ate;
  end if;
end;
$$;

create or replace function public.ligar_chat_escola(p_ligado boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not privado.eh_professor() then
    raise exception 'Só o professor liga ou desliga o chat.' using errcode = '42501';
  end if;
  update public.chat_escola_config set ligado = coalesce(p_ligado, false);
  perform privado.avisar_chat('chat-estado', jsonb_build_object('ligado', coalesce(p_ligado, false)));
end;
$$;

revoke all on function public.enviar_mensagem_escola(text), public.chat_escola(), public.estado_chat_escola(),
  public.denunciar_mensagem_escola(bigint), public.apagar_mensagem_escola(bigint),
  public.silenciar_no_chat(uuid, integer), public.ligar_chat_escola(boolean) from public, anon;
grant execute on function public.enviar_mensagem_escola(text), public.chat_escola(), public.estado_chat_escola(),
  public.denunciar_mensagem_escola(bigint), public.apagar_mensagem_escola(bigint),
  public.silenciar_no_chat(uuid, integer), public.ligar_chat_escola(boolean) to authenticated;
