# Créditos e licenças

Todo recurso de terceiros usado no Órbita, com autor, link e licença.
Ao adicionar um recurso novo, atualize este arquivo e `web/src/data/creditos.ts` (página Créditos do site).

## Fontes

Hospedadas no próprio site (pacotes Fontsource), sem CDN.

| Recurso | Autor | Link | Licença | Uso |
| --- | --- | --- | --- | --- |
| Inter | Rasmus Andersson e The Inter Project Authors | https://github.com/rsms/inter | SIL Open Font License 1.1 | Texto e títulos |
| JetBrains Mono | JetBrains e The JetBrains Mono Project Authors | https://github.com/JetBrains/JetBrainsMono | SIL Open Font License 1.1 | Código |
| Press Start 2P | Cody "CodeMan38" Boisclair | https://fonts.google.com/specimen/Press+Start+2P | SIL Open Font License 1.1 | Detalhes em pixel (logo e selos) |
| Orbita Pixel Acentos (derivada da Press Start 2P) | Cody "CodeMan38" Boisclair; maiúsculas acentuadas redesenhadas para o Órbita (`web/scripts/fonte-pixel-acentos.py`) | https://fonts.google.com/specimen/Press+Start+2P | SIL Open Font License 1.1 | Maiúsculas acentuadas nos selos em pixel |
| Fontsource | Fontsource contributors | https://fontsource.org | MIT (pacotes) | Empacota as fontes |

## Bibliotecas e ferramentas

| Recurso | Autor | Link | Licença | Uso |
| --- | --- | --- | --- | --- |
| React | Meta Platforms e colaboradores | https://react.dev | MIT | Interface do site |
| React Router | Remix Software e colaboradores | https://reactrouter.com | MIT | Navegação entre páginas |
| supabase-js | Supabase | https://github.com/supabase/supabase-js | MIT | Login, cadastro e acesso ao banco pelo site |
| Vite | Evan You e colaboradores | https://vite.dev | MIT | Compilação do site |
| TypeScript | Microsoft | https://www.typescriptlang.org | Apache 2.0 | Linguagem do código |
| Vitest | Vitest team | https://vitest.dev | MIT | Testes automáticos |
| Testing Library | Kent C. Dodds e colaboradores | https://testing-library.com | MIT | Testes de interface |
| jsdom | Colaboradores do jsdom | https://github.com/jsdom/jsdom | MIT | Navegador simulado nos testes |
| Oxlint | Boshen e colaboradores do Oxc | https://oxc.rs | MIT | Revisão automática do código (lint) |
| Playwright | Microsoft | https://playwright.dev | Apache 2.0 | Testes de ponta a ponta no navegador |
| Supabase CLI | Supabase | https://github.com/supabase/cli | MIT | Banco local, migrations e testes |
| pgTAP | David E. Wheeler e colaboradores | https://pgtap.org | PostgreSQL License | Testes das regras do banco |
| CodeMirror 6 | Marijn Haverbeke e colaboradores | https://codemirror.net | MIT | Editor de código do laboratório |
| Pyodide | Colaboradores do Pyodide | https://pyodide.org | Mozilla Public License 2.0 | Python rodando no navegador, no laboratório (arquivos servidos pelo próprio site, sem modificação) |

## Arte

| Recurso | Autor | Licença | Uso |
| --- | --- | --- | --- |
| Céu de estrelas, planeta da página inicial, cadeado, favicon e topo dos e-mails | QYUDEV. | Arte original do projeto, todos os direitos reservados (LICENCA-ARTE.md) | Fundo, ilustração, ícones e e-mails de cadastro e senha |
| Bonecos e peças do avatar, medalhas e patentes | QYUDEV. | Arte original do projeto, todos os direitos reservados (LICENCA-ARTE.md) | Hangar, ponte e painel do professor |

---

Desenvolvido por **QYUDEV.** — https://jacobbv.github.io

## Arte gerada (prévia da Forca)

| Recurso | Autor | Link | Licença | Uso |
| --- | --- | --- | --- | --- |
| Folhas `web/public/sprites/forca/` (nebulosa, estação e astronauta) | Geradas no SpriteCook a partir de descrições do projeto (modelos pixel-engine-image-v1 e gemini-nano-banana-2.1), conta do mantenedor | https://spritecook.ai | Conforme os termos do SpriteCook para o plano em uso (a confirmar pelo mantenedor antes de publicar) | Prévia da nova Forca do código; ainda não usada no jogo |
| Folha `web/public/sprites/cacabugs/borda.png` (borda de tijolos com musgo) | Gerada no SpriteCook (modelo pixel-engine-image-v1), conta do mantenedor | https://spritecook.ai | Conforme os termos do SpriteCook para o plano em uso (a confirmar pelo mantenedor antes de publicar) | Prévia do novo Caça-bugs; ainda não usada no jogo. O chefão olho roxo (`cenas/chefeRoxo.ts`) foi desenhado no Pixelwright, arte própria do projeto |
| Sprites de cena em `web/src/lib/pixelArt/cenas/spritesPixelwright.ts` (console de tarefa, infecção, bola, bandeirinha, luminária de porta) e `chefeRoxo.ts` (chefão) | Desenhados à mão no Pixelwright para o projeto | Pixelwright (conector do estúdio de pixel art) | Arte própria do projeto (sem imagem de terceiros) | Prévias do Impostor, Futebol e Caça-bugs |
| Fundo `web/public/sprites/futebol/campo.webp` (campo inclinado com moldura, gols, propulsores, nebulosa e planeta) | Imagem gerada com IA (Gemini e Canva, conta do mantenedor/IF) e reduzida para 1920×1080; só o fundo, jogadores, bola, nomes e placar são desenhados por código | Gemini / Canva | Conforme os termos de cada serviço para o plano usado (a confirmar pelo mantenedor antes de publicar) | Fundo do Futebol espacial (treino e ao vivo) |
| Fundo `web/public/sprites/cacabugs/fundo.png` e `fase.png` (a fase de 2560×180 é montada a partir do fundo, repetindo o trecho central espelhado e com tons por zona; masmorra espacial com plataformas, escadas e núcleos verdes) | Imagem gerada com IA (Gemini, conta do mantenedor), reduzida para 320×180 com 48 cores | Gemini | Conforme os termos do serviço para o plano usado (a confirmar pelo mantenedor antes de publicar) | Fundo do Caça-bugs; plataformas e escadas são só decoração, o jogo real só tem chão |
| Folhas `web/public/sprites/cacabugs/tocha.png` (tocha animada, 6 quadros) e `chefe.png` (chefão olho roxo 64×64, 8 quadros) | Desenhadas à mão no Pixelwright para o projeto; o brilho das tochas é feito por código | Pixelwright (conector do estúdio de pixel art) | Arte própria do projeto (sem imagem de terceiros) | Caça-bugs |
| Monstros próprios de cada cenário do Caça-bugs em `web/src/lib/pixelArt/cenas/monstrosCacaBugs.ts` (golem, medusa, yeti, fantasma, planta carnívora; 24×24, 2 quadros) | Desenhados à mão no Pixelwright para o projeto (projeto "Caça-bugs prévia"); a animação e a troca por cenário são feitas por código | Pixelwright (conector do estúdio de pixel art) | Arte própria do projeto (sem imagem de terceiros) | Caça-bugs |
| Imagens `web/public/sprites/castelo/` (herói, morcego, esqueleto, fantasma, armadura, Guardião do Loop, chão e fundo do castelo) | Geradas no Pixellab (modelo pixflux, plano grátis) a partir de descrições do projeto, conta do mantenedor | https://www.pixellab.ai | O plano mostra uso comercial permitido, com nota de rodapé (conferir nos termos antes de publicar) | Castelo do Código (ainda não ligado a nenhuma tela) |
