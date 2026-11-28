-- =============================================================================
-- Apostila em PDF de cada unidade
-- -----------------------------------------------------------------------------
-- * Bucket privado "apostilas": só PDF, até 25 MB. Caminho:
--   unidades/<id da unidade>/apostila-<número>.pdf
-- * Uma linha por unidade em public.apostilas_unidade aponta para o arquivo.
-- * O professor envia, troca e apaga. O aluno só vê a apostila de uma unidade
--   em que existe ao menos uma aula liberada para a turma em que está aprovado
--   (a mesma regra das aulas). O banco confere em cada download.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('apostilas', 'apostilas', false, 26214400, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create table public.apostilas_unidade (
  unidade_id bigint primary key references public.unidades (id) on delete cascade,
  caminho_storage text not null
    check (caminho_storage ~ '^unidades/[0-9]+/apostila-[0-9]+\.pdf$'),
  atualizada_em timestamptz not null default now()
);

comment on table public.apostilas_unidade is
  'PDF da apostila de cada unidade, no bucket privado "apostilas". Só quem vê alguma aula da unidade abre.';

-- Pode ver a apostila desta unidade? Professor sempre; aluno se há aula liberada
-- na unidade para uma oferta em que está aprovado (ou aula pública).
create or replace function privado.pode_ver_unidade(p_unidade_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.eh_professor()
    or exists (
      select 1
      from public.aulas a
      where a.unidade_id = p_unidade_id
        and privado.pode_ver_aula(a.id)
    );
$$;

revoke all on function privado.pode_ver_unidade(bigint) from public;
grant execute on function privado.pode_ver_unidade(bigint) to authenticated;

create or replace function privado.pode_ler_apostila(p_caminho text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.eh_professor()
    or exists (
      select 1
      from public.apostilas_unidade ap
      where ap.caminho_storage = p_caminho
        and privado.pode_ver_unidade(ap.unidade_id)
    );
$$;

revoke all on function privado.pode_ler_apostila(text) from public;
grant execute on function privado.pode_ler_apostila(text) to authenticated;

alter table public.apostilas_unidade enable row level security;

revoke all on public.apostilas_unidade from anon, authenticated;
grant select, insert, update, delete on public.apostilas_unidade to authenticated;

create policy "apostilas_unidade: quem vê a unidade lê"
  on public.apostilas_unidade for select to authenticated
  using (privado.pode_ver_unidade(unidade_id));

create policy "apostilas_unidade: professor envia"
  on public.apostilas_unidade for insert to authenticated
  with check ((select privado.eh_professor()));

create policy "apostilas_unidade: professor troca"
  on public.apostilas_unidade for update to authenticated
  using ((select privado.eh_professor()))
  with check ((select privado.eh_professor()));

create policy "apostilas_unidade: professor apaga"
  on public.apostilas_unidade for delete to authenticated
  using ((select privado.eh_professor()));

create policy "apostilas (arquivos): quem vê a unidade baixa"
  on storage.objects for select to authenticated
  using (bucket_id = 'apostilas' and privado.pode_ler_apostila(name));

create policy "apostilas (arquivos): professor envia"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'apostilas' and (select privado.eh_professor()));

create policy "apostilas (arquivos): professor substitui"
  on storage.objects for update to authenticated
  using (bucket_id = 'apostilas' and (select privado.eh_professor()))
  with check (bucket_id = 'apostilas' and (select privado.eh_professor()));

create policy "apostilas (arquivos): professor apaga"
  on storage.objects for delete to authenticated
  using (bucket_id = 'apostilas' and (select privado.eh_professor()));
