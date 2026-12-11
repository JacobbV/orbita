-- Lojinha: pets, exóticos e fundos do retrato (arte aprovada em 11/12/2026).
--
-- Três camadas novas no boneco:
-- - pet: bichinho ao lado do boneco (o robô flutua);
-- - costas: peça atrás do corpo (asas, jetpack, capa);
-- - fundo: decoração atrás do boneco no retrato grande.
-- As peças exóticas de cabeça usam a camada que já existe (acessorio-cabeca).
--
-- Todas são da loja, sem XP mínimo. A arte fica no site (web/src/arte/avatar.ts);
-- aqui ficam só o catálogo, o preço e se está à venda. A compra e a conferência
-- do boneco continuam nas funções da lojinha (comprar_peca e salvar_avatar).

alter table public.pecas drop constraint pecas_camada_check;
alter table public.pecas add constraint pecas_camada_check check (camada in (
  'base', 'altura', 'corpo', 'pele', 'rosto', 'barba', 'cabelo', 'cor-do-cabelo',
  'roupa', 'parte-de-baixo', 'pes', 'acessorio-cabeca', 'acessorio-rosto', 'acessorio-corpo',
  'pet', 'costas', 'fundo'
));

insert into public.pecas (id, camada, nome, para, xp_minimo, ordem, preco, na_loja) values
  ('pet-gato', 'pet', 'Gato espacial', 'todos', 0, 200, 100, true),
  ('pet-caramelo', 'pet', 'Cachorro caramelo', 'todos', 0, 201, 100, true),
  ('pet-capivara', 'pet', 'Capivara', 'todos', 0, 202, 100, true),
  ('pet-robo', 'pet', 'Robô ajudante', 'todos', 0, 203, 150, true),
  ('pet-polvo', 'pet', 'Polvo alienígena', 'todos', 0, 204, 120, true),
  ('pet-dragao', 'pet', 'Mini-dragão', 'todos', 0, 205, 150, true),
  ('exotico-aureola', 'acessorio-cabeca', 'Auréola', 'todos', 0, 210, 100, true),
  ('exotico-coroa', 'acessorio-cabeca', 'Coroa estelar', 'todos', 0, 211, 120, true),
  ('exotico-antenas', 'acessorio-cabeca', 'Antenas alienígenas', 'todos', 0, 212, 100, true),
  ('exotico-asas', 'costas', 'Asas cósmicas', 'todos', 0, 220, 200, true),
  ('exotico-jetpack', 'costas', 'Jetpack', 'todos', 0, 221, 150, true),
  ('exotico-capa', 'costas', 'Capa galáctica', 'todos', 0, 222, 120, true),
  ('fundo-nebulosa', 'fundo', 'Nebulosa', 'todos', 0, 230, 100, true),
  ('fundo-planeta', 'fundo', 'Planeta com anel', 'todos', 0, 231, 100, true),
  ('fundo-janela', 'fundo', 'Janela da nave', 'todos', 0, 232, 100, true),
  ('fundo-sertao', 'fundo', 'Noite no sertão', 'todos', 0, 233, 100, true),
  ('fundo-plataforma', 'fundo', 'Plataforma de pouso', 'todos', 0, 234, 100, true)
on conflict (id) do update set
  camada = excluded.camada, nome = excluded.nome, para = excluded.para, xp_minimo = excluded.xp_minimo,
  ordem = excluded.ordem, preco = excluded.preco, na_loja = excluded.na_loja;
