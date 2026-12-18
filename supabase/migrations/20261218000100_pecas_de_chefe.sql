-- =============================================================================
-- Chefe da unidade (etapa C3): peças raras ganhas ao derrotar o chefe
-- -----------------------------------------------------------------------------
-- * Quatro peças novas no catálogo (arte em web/src/arte/avatar.ts), sem preço e
--   fora da loja: só quem tem uma derrota de chefe valendo (a confirmar ou
--   confirmada) pode usar.
-- * A peça aponta para o chefe pelo nome sem acento e em minúsculas
--   (pecas.chefe_chave). Se a reconferência retirar a derrota, a peça sai do
--   boneco junto.
-- * public.pecas_de_chefe_ganhas() lista as peças que o aluno logado já ganhou.
-- =============================================================================

alter table public.pecas add column chefe_chave text;
comment on column public.pecas.chefe_chave is
  'Peça rara de chefe: nome do chefe sem acento e em minúsculas. Só quem o derrotou pode usar.';

-- Nome do chefe sem acento, em minúsculas e com um espaço entre as palavras.
create or replace function privado.chave_do_chefe(p_nome text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    lower(translate(btrim(coalesce(p_nome, '')),
      'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇç',
      'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCc')),
    '\s+', ' ', 'g');
$$;

revoke all on function privado.chave_do_chefe(text) from public;

-- O aluno derrotou algum chefe com este nome (derrota valendo)?
create or replace function privado.derrotou_chefe(p_aluno_id uuid, p_chave text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.chefes_derrotados d
    join public.chefes c on c.id = d.chefe_id
    where d.aluno_id = p_aluno_id
      and d.situacao <> 'retirada'
      and privado.chave_do_chefe(c.nome) = p_chave
  );
$$;

revoke all on function privado.derrotou_chefe(uuid, text) from public;

insert into public.pecas (id, camada, nome, para, xp_minimo, ordem, preco, na_loja, chefe_chave) values
  ('chefe-bugzilla', 'acessorio-cabeca', 'Antenas de Bugzilla', 'todos', 0, 240, null, false, 'bugzilla'),
  ('pet-hidra', 'pet', 'Mini-hidra', 'todos', 0, 241, null, false, 'hidra do if'),
  ('chefe-verme', 'costas', 'Cauda do Verme', 'todos', 0, 242, null, false, 'verme do loop infinito'),
  ('chefe-colosso', 'acessorio-corpo', 'Placa do Colosso', 'todos', 0, 243, null, false, 'colosso de matrizes')
on conflict (id) do update set
  camada = excluded.camada, nome = excluded.nome, para = excluded.para, xp_minimo = excluded.xp_minimo,
  ordem = excluded.ordem, preco = excluded.preco, na_loja = excluded.na_loja, chefe_chave = excluded.chefe_chave;

-- Peça que o aluno pode usar agora? (papel, XP da patente, compra e derrota de chefe)
create or replace function privado.pode_usar_peca(p_peca public.pecas, p_aluno_id uuid, p_papel text, p_xp integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (p_peca.para = 'todos' or p_peca.para = p_papel)
    and p_peca.xp_minimo <= p_xp
    and (p_peca.preco is null or p_papel = 'professor'
         or exists (select 1 from public.compras c
                    where c.aluno_id = p_aluno_id and c.peca_id = p_peca.id and c.devolvida_em is null))
    and (p_peca.chefe_chave is null or p_papel = 'professor'
         or privado.derrotou_chefe(p_aluno_id, p_peca.chefe_chave));
$$;

revoke all on function privado.pode_usar_peca(public.pecas, uuid, text, integer) from public;

-- Peças de chefe que o aluno logado já ganhou.
create or replace function public.pecas_de_chefe_ganhas()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(p.id order by p.ordem), '{}')
  from public.pecas p
  where p.chefe_chave is not null
    and privado.derrotou_chefe((select auth.uid()), p.chefe_chave);
$$;

revoke all on function public.pecas_de_chefe_ganhas() from public, anon;
grant execute on function public.pecas_de_chefe_ganhas() to authenticated;

-- A derrota mudou (ganhou ou foi retirada): a peça rara sai do boneco se deixou de valer.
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

  perform privado.tirar_pecas_trancadas(p_aluno_id);
end;
$$;

revoke all on function privado.sincronizar_chefe(bigint, uuid) from public;
