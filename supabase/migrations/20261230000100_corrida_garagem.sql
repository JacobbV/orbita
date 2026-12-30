-- Garagem da Corrida Orbital: progresso de piloto, medalhas, compra de carros e
-- melhorias com as mesmas moedinhas da lojinha. Nada é apagado.
--
-- A pontuação é calculada no navegador; por isso o banco limita o que a corrida
-- rende: 1 moedinha por pódio, no máximo 3 por dia, e um registro por minuto.

create table public.corrida_pilotos (
  aluno_id uuid primary key references public.perfis (id) on delete cascade,
  pontos integer not null default 0 check (pontos >= 0),
  corridas integer not null default 0 check (corridas >= 0),
  ultima_corrida timestamptz
);

create table public.corrida_medalhas (
  aluno_id uuid not null references public.perfis (id) on delete cascade,
  pista text not null,
  lugar smallint not null check (lugar between 1 and 3),
  primary key (aluno_id, pista)
);

create table public.corrida_compras (
  aluno_id uuid not null references public.perfis (id) on delete cascade,
  item text not null check (char_length(item) <= 60),
  preco integer not null check (preco > 0),
  comprada_em timestamptz not null default now(),
  primary key (aluno_id, item)
);

alter table public.corrida_pilotos enable row level security;
alter table public.corrida_medalhas enable row level security;
alter table public.corrida_compras enable row level security;
revoke all on public.corrida_pilotos, public.corrida_medalhas, public.corrida_compras from anon, authenticated;
grant select on public.corrida_pilotos, public.corrida_medalhas, public.corrida_compras to authenticated;

create policy "corrida pilotos: o próprio ou o professor"
  on public.corrida_pilotos for select to authenticated
  using (aluno_id = (select auth.uid()) or (select privado.eh_professor()));
create policy "corrida medalhas: o próprio ou o professor"
  on public.corrida_medalhas for select to authenticated
  using (aluno_id = (select auth.uid()) or (select privado.eh_professor()));
create policy "corrida compras: o próprio ou o professor"
  on public.corrida_compras for select to authenticated
  using (aluno_id = (select auth.uid()) or (select privado.eh_professor()));

-- Novo motivo de moedinha: pódio na corrida.
alter table public.moedas_eventos drop constraint moedas_eventos_motivo_check;
alter table public.moedas_eventos
  add constraint moedas_eventos_motivo_check
  check (motivo in ('boas-vindas', 'prova', 'aula-completa', 'unidade-completa', 'professor', 'troca', 'corrida'));

-- O saldo agora desconta também o que foi gasto na garagem.
create or replace function privado.saldo_de_moedas(p_aluno_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (
    coalesce((select sum(quantidade) from public.moedas_eventos where aluno_id = p_aluno_id), 0)
    - coalesce((select sum(preco) from public.compras where aluno_id = p_aluno_id and devolvida_em is null), 0)
    - coalesce((select sum(preco) from public.corrida_compras where aluno_id = p_aluno_id), 0)
  )::integer;
$$;

revoke all on function privado.saldo_de_moedas(uuid) from public;

create or replace function public.moedas_da_turma(p_turma_disciplina_id bigint)
returns table (aluno_id uuid, nome text, apelido text, moedas integer, ganhas integer, gastas integer, xp integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_professor();
  return query
    select p.id, p.nome, p.apelido, privado.saldo_de_moedas(p.id),
      coalesce((select sum(me.quantidade) from public.moedas_eventos me where me.aluno_id = p.id and me.quantidade > 0), 0)::integer,
      (coalesce((select sum(c.preco) from public.compras c where c.aluno_id = p.id and c.devolvida_em is null), 0)
        + coalesce((select sum(cc.preco) from public.corrida_compras cc where cc.aluno_id = p.id), 0))::integer,
      privado.xp_total(p.id)
    from public.matriculas m
    join public.perfis p on p.id = m.aluno_id
    where m.turma_disciplina_id = p_turma_disciplina_id and m.status = 'aprovado'
    order by p.nome;
end;
$$;

revoke all on function public.moedas_da_turma(bigint) from public, anon;
grant execute on function public.moedas_da_turma(bigint) to authenticated;

-- Nível de piloto pelos pontos somados (os mesmos degraus do site).
create or replace function privado.nivel_de_piloto(p_pontos integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select count(*)::integer from unnest(array[0, 3000, 8000, 15000, 25000, 40000]) as minimo where p_pontos >= minimo;
$$;

revoke all on function privado.nivel_de_piloto(integer) from public;

create or replace function privado.garagem_de(p_aluno_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'pontos', coalesce((select pontos from public.corrida_pilotos where aluno_id = p_aluno_id), 0),
    'corridas', coalesce((select corridas from public.corrida_pilotos where aluno_id = p_aluno_id), 0),
    'medalhas', coalesce((select jsonb_object_agg(pista, lugar) from public.corrida_medalhas where aluno_id = p_aluno_id), '{}'::jsonb),
    'comprados', coalesce((select jsonb_agg(item order by item) from public.corrida_compras where aluno_id = p_aluno_id), '[]'::jsonb),
    'moedas', privado.saldo_de_moedas(p_aluno_id),
    'moedas_hoje', coalesce((select sum(quantidade) from public.moedas_eventos
      where aluno_id = p_aluno_id and motivo = 'corrida'
        and (criado_em at time zone 'America/Fortaleza')::date = (now() at time zone 'America/Fortaleza')::date), 0)
  );
$$;

revoke all on function privado.garagem_de(uuid) from public;

create or replace function public.corrida_garagem()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return privado.garagem_de(privado.exigir_aluno());
end;
$$;

revoke all on function public.corrida_garagem() from public, anon;
grant execute on function public.corrida_garagem() to authenticated;

-- Itens: 'carro:<id>' e 'melhoria:<id>:<atributo>:<degrau>'.
create or replace function public.corrida_comprar(p_item text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aluno uuid := privado.exigir_aluno();
  v_partes text[] := string_to_array(coalesce(p_item, ''), ':');
  v_carro text := v_partes[2];
  v_preco integer;
  v_nivel integer := 1;
  v_ouros integer := 0;
  v_pontos integer;
  v_gratis constant text[] := array['ciano', 'plasma', 'estrela', 'nebulosa', 'verde'];
  v_pagos constant text[] := array['hatch', 'sedan', 'baixo', 'caminhao', 'carreta', 'bigfoot'];
begin
  -- Uma compra por vez para o mesmo aluno (a mesma trava da lojinha).
  perform 1 from public.perfis where id = v_aluno for update;

  if p_item ~ '^carro:[a-z]+$' then
    select preco, nivel, ouros into v_preco, v_nivel, v_ouros
    from (values ('hatch', 15, 1, 0), ('sedan', 25, 1, 0), ('baixo', 60, 2, 0),
                 ('caminhao', 80, 2, 0), ('carreta', 120, 3, 0), ('bigfoot', 200, 3, 3)) as c(id, preco, nivel, ouros)
    where c.id = v_carro;
  elsif p_item ~ '^melhoria:[a-z]+:(velocidade|aceleracao|curva|frenagem):[123]$' then
    if v_carro = any (v_pagos) then
      if not exists (select 1 from public.corrida_compras where aluno_id = v_aluno and item = 'carro:' || v_carro) then
        raise exception 'Compre o carro antes de melhorar.' using errcode = '22023';
      end if;
    elsif not (v_carro = any (v_gratis)) then
      raise exception 'Este item não existe.' using errcode = '22023';
    end if;
    if v_partes[4]::integer > 1 and not exists (
      select 1 from public.corrida_compras
      where aluno_id = v_aluno and item = 'melhoria:' || v_carro || ':' || v_partes[3] || ':' || (v_partes[4]::integer - 1)
    ) then
      raise exception 'Compre o degrau anterior antes.' using errcode = '22023';
    end if;
    v_preco := v_partes[4]::integer * 10;
  end if;

  if v_preco is null then
    raise exception 'Este item não existe.' using errcode = '22023';
  end if;
  if exists (select 1 from public.corrida_compras where aluno_id = v_aluno and item = p_item) then
    raise exception 'Você já comprou este item.' using errcode = '22023';
  end if;
  v_pontos := coalesce((select pontos from public.corrida_pilotos where aluno_id = v_aluno), 0);
  if privado.nivel_de_piloto(v_pontos) < v_nivel
     or (select count(*) from public.corrida_medalhas where aluno_id = v_aluno and lugar = 1) < v_ouros then
    raise exception 'Este carro ainda está trancado.' using errcode = '22023';
  end if;
  if privado.saldo_de_moedas(v_aluno) < v_preco then
    raise exception 'Faltam % moedas.', v_preco - privado.saldo_de_moedas(v_aluno) using errcode = '22023';
  end if;
  insert into public.corrida_compras (aluno_id, item, preco) values (v_aluno, p_item, v_preco);
  return privado.garagem_de(v_aluno);
end;
$$;

revoke all on function public.corrida_comprar(text) from public, anon;
grant execute on function public.corrida_comprar(text) to authenticated;

create or replace function public.corrida_terminar(p_pista text, p_lugar integer, p_pontos integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_aluno uuid := privado.exigir_aluno();
  v_nivel integer;
  v_piloto public.corrida_pilotos%rowtype;
  v_ganhou boolean := false;
begin
  select nivel into v_nivel
  from (values ('saturno', 1), ('cristais', 1), ('asteroides', 1), ('orion', 2), ('gelo', 3), ('buraco', 4)) as p(id, nivel)
  where p.id = p_pista;
  if v_nivel is null or p_lugar is null or p_lugar < 1 or p_lugar > 6 or p_pontos is null or p_pontos < 0 or p_pontos > 10000 then
    raise exception 'Corrida inválida.' using errcode = '22023';
  end if;
  perform 1 from public.perfis where id = v_aluno for update;
  insert into public.corrida_pilotos (aluno_id) values (v_aluno) on conflict do nothing;
  select * into v_piloto from public.corrida_pilotos where aluno_id = v_aluno;
  if privado.nivel_de_piloto(v_piloto.pontos) < v_nivel then
    raise exception 'Esta pista ainda está trancada.' using errcode = '22023';
  end if;

  -- Uma corrida de verdade dura mais que um minuto.
  if v_piloto.ultima_corrida is null or v_piloto.ultima_corrida <= now() - interval '60 seconds' then
    update public.corrida_pilotos
    set pontos = pontos + p_pontos, corridas = corridas + 1, ultima_corrida = now()
    where aluno_id = v_aluno;
    if p_lugar <= 3 then
      insert into public.corrida_medalhas as m (aluno_id, pista, lugar) values (v_aluno, p_pista, p_lugar)
      on conflict (aluno_id, pista) do update set lugar = least(m.lugar, excluded.lugar);
      if (privado.garagem_de(v_aluno) ->> 'moedas_hoje')::integer < 3 then
        insert into public.moedas_eventos (aluno_id, quantidade, motivo, descricao)
        values (v_aluno, 1, 'corrida', 'Pódio na Corrida Orbital');
        v_ganhou := true;
      end if;
    end if;
  end if;
  return jsonb_build_object('ganhou_moeda', v_ganhou, 'garagem', privado.garagem_de(v_aluno));
end;
$$;

revoke all on function public.corrida_terminar(text, integer, integer) from public, anon;
grant execute on function public.corrida_terminar(text, integer, integer) to authenticated;
