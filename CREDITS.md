# Créditos e licenças

Todo recurso de terceiros usado no Órbita, com autor, link e licença.
Ao adicionar um recurso novo, atualize este arquivo e `web/src/data/creditos.ts` (página Créditos do site).

## Fontes

Hospedadas no próprio site (pacotes Fontsource), sem CDN.

| Recurso | Autor | Link | Licença | Uso |
| --- | --- | --- | --- | --- |
| Inter | Rasmus Andersson e The Inter Project Authors | https://github.com/rsms/inter | SIL Open Font License 1.1 | Texto e títulos |
| Inter Black Italic (recorte com as letras do português) | Rasmus Andersson e The Inter Project Authors | https://github.com/rsms/inter | SIL Open Font License 1.1 | Títulos do menu do Órbita GP (página de teste), em `web/src/corrida/menu/letra.woff2` |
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
| Firebase JavaScript SDK | Google | https://github.com/firebase/firebase-js-sdk | Apache 2.0 | Conta, jogo salvo e amigos do Órbita GP |
| three.js | Mrdoob e colaboradores | https://threejs.org | MIT | Desenho 3D do jogo de corrida (em teste) |
| CodeMirror 6 | Marijn Haverbeke e colaboradores | https://codemirror.net | MIT | Editor de código do laboratório |
| Pyodide | Colaboradores do Pyodide | https://pyodide.org | Mozilla Public License 2.0 | Python rodando no navegador, no laboratório (arquivos servidos pelo próprio site, sem modificação) |

## Arte

| Recurso | Autor | Licença | Uso |
| --- | --- | --- | --- |
| Céu de estrelas, planeta da página inicial, cadeado, favicon e topo dos e-mails | QYUDEV. | Arte original do projeto, todos os direitos reservados (LICENCA-ARTE.md) | Fundo, ilustração, ícones e e-mails de cadastro e senha |
| Bonecos e peças do avatar, medalhas e patentes | QYUDEV. | Arte original do projeto, todos os direitos reservados (LICENCA-ARTE.md) | Hangar, ponte e painel do professor |
| Sprites de cena em `web/src/lib/pixelArt/cenas/spritesPixelwright.ts` (console de tarefa, infecção, bola, bandeirinha, luminária de porta) e `chefeRoxo.ts` | QYUDEV., desenhados à mão no Pixelwright (estúdio de pixel art) | Arte original do projeto, todos os direitos reservados (LICENCA-ARTE.md) | Impostor, Futebol, Escola virtual e Caça-bugs |
| Folhas `web/public/sprites/cacabugs/tocha.png` (6 quadros), `chefe.png` (chefão olho roxo, 8 quadros) e `esgoto.png` (2 quadros) | QYUDEV., desenhadas à mão no Pixelwright; brilho das tochas e olhos piscando feitos por código | Arte original do projeto, todos os direitos reservados (LICENCA-ARTE.md) | Caça-bugs |
| Monstros de cada cenário do Caça-bugs em `web/src/lib/pixelArt/cenas/monstrosCacaBugs.ts` (golem, medusa, yeti, fantasma e planta carnívora; 24×24, 2 quadros) | QYUDEV., desenhados à mão no Pixelwright; animação e troca por cenário feitas por código | Arte original do projeto, todos os direitos reservados (LICENCA-ARTE.md) | Caça-bugs |
| `web/public/sprites/cacabugs/escada.png` e cards `web/public/sprites/jogos/` de Caça-bugs, Caça-palavras, Futebol, Impostor, Memória e Xadrez | QYUDEV., desenhados por código ou capturados das telas desenhadas por código | Arte original do projeto, todos os direitos reservados (LICENCA-ARTE.md) | Caça-bugs e cards da sala de jogos |

## Sons

Gravações do Freesound, recortadas em trechos de giro constante por `web/scripts/motores-gravados.py`. Consultadas em 29 e 30/12/2026.

| Arquivo em `web/src/corrida/motores/` | Gravação | Autor | Fonte | Licença | Uso |
| --- | --- | --- | --- | --- | --- |
| `esportivo.mp3` | Ferrari 360 Spider - engine sound | PritzProductions | https://freesound.org/people/PritzProductions/sounds/241083/ | CC0 1.0 | Motor da corrida realista (página de teste) |
| `gt.mp3` | mustang 8.wav (Mustang GT500) | VacekH | https://freesound.org/people/VacekH/sounds/205509/ | CC0 1.0 | Motor da corrida realista (página de teste) |
| `gt.mp3` (ponto morto) | Ford Mustang Engine (1985).wav | lmbubec | https://freesound.org/people/lmbubec/sounds/119449/ | CC0 1.0 | Motor da corrida realista (página de teste) |
| `hatch.mp3` | Car Engine Contact Recording-Mini Cooper S 2019_Gear Shift.wav | TheLittleCrow | https://freesound.org/people/TheLittleCrow/sounds/669623/ | CC0 1.0 | Motor da corrida realista (página de teste) |
| `hatch.mp3` (ponto morto) | Lotus Elise start rev idle.aif | victormalloy | https://freesound.org/people/victormalloy/sounds/113205/ | CC0 1.0 | Motor da corrida realista (página de teste) |
| `prototipo.mp3` | Car Engine: Maserati GranTurismo Switch to Sport Mode and Launch | myeclecticself | https://freesound.org/people/myeclecticself/sounds/585215/ | CC0 1.0 | Motor da corrida realista (página de teste) |
| `suv.mp3` | 1974 Camaro Engine Start and Takeoff | alelizama | https://freesound.org/people/alelizama/sounds/369522/ | CC0 1.0 | Motor da corrida realista (página de teste) |
| `seda.mp3` | VW Golf GTI Pull Away (Zoom H2n M&S).wav | EverydaySounds | https://freesound.org/people/EverydaySounds/sounds/268623/ | CC0 1.0 | Motor da corrida realista (página de teste) |
| `seda.mp3` (ponto morto) | Car, BMW M6, Start, Idle, Accelerate | Kinoton | https://freesound.org/people/Kinoton/sounds/478597/ | CC0 1.0 | Motor da corrida realista (página de teste) |

## Imagens geradas com IA

Imagens criadas com ferramentas de inteligência artificial a partir de descrições do projeto, na conta do mantenedor, e depois reduzidas ou recortadas. Não são declaradas como arte original do projeto (LICENCA-ARTE.md não se aplica a elas): o uso de cada uma segue os termos da ferramenta que a gerou. Nenhum dos termos abaixo exige crédito à ferramenta; a ferramenta é citada aqui por transparência.

Termos consultados em 11/12/2026.

| Imagens | Ferramenta | Onde aparece | O que os termos dizem | Situação |
| --- | --- | --- | --- | --- |
| `web/public/sprites/castelo/` (herói, morcego, esqueleto, fantasma, armadura, Guardião do Loop, chão e fundo) e o card `web/public/sprites/jogos/castelo.webp` | Pixellab (modelo pixflux, plano grátis) | Castelo do Código, em /jogos | Termos de 30/10/2026, itens 1.3 e 3.3: quem gera mantém a propriedade e pode usar com fins comerciais ou não, sem pedir permissão; proibido usar para treinar outros modelos. Sem exigência de crédito. https://www.pixellab.ai/termsofservice | Uso permitido pelos termos |
| `web/public/sprites/forca/` (nebulosa, estação e astronauta) e o card `web/public/sprites/jogos/forca.webp` | SpriteCook (modelos pixel-engine-image-v1 e gemini-nano-banana-2.1) | Forca, em /jogos | Termos com vigência em 12/11/2026, item 6: quem gera pode usar, reproduzir e distribuir as imagens; itens 1 e 8: valem também as políticas dos provedores dos modelos (entre eles Google Gemini). Página de preços: uso comercial incluído em todos os planos, inclusive o grátis, sem precisar de crédito. Os termos não falam em propriedade das imagens. https://www.spritecook.ai/terms e https://www.spritecook.ai/pricing | Uso permitido pelos termos; propriedade não definida pela ferramenta |
| `web/public/sprites/cacabugs/borda.png` (borda de tijolos com musgo) | SpriteCook (modelo pixel-engine-image-v1) | Nenhuma tela (arquivo publicado junto com o site, mas sem uso) | Os mesmos termos do SpriteCook acima | Uso permitido pelos termos; candidata a remoção por não ter uso |
| `web/public/sprites/cacabugs/fundo.png` e `fase.png` (masmorra espacial) | Gemini (aplicativo do Google) | Caça-bugs, em /jogos | Termos de Serviço do Google (vigência 30/07/2026): "Google won't claim ownership over that content" (o Google não reivindica a propriedade do conteúdo gerado); proibido fazer passar conteúdo de IA por criação humana. Política de uso proibido de IA generativa (17/12/2024), item 4.5: proibido dizer que o conteúdo foi feito só por pessoa, para enganar. Sem exigência de crédito. https://policies.google.com/terms e https://policies.google.com/terms/generative-ai/use-policy | Uso permitido pelos termos, desde que identificada como imagem de IA (feito nesta página) |
| `web/public/sprites/cacabugs/masmorra/`, `caverna/`, `espaco/`, `gelo/` e `selva/` (camadas fundo, meio, frente e mundo de cada cenário) | Gemini (aplicativo do Google) | Caça-bugs, em /jogos (masmorra, caverna e espaço nos níveis; gelo e selva nas fases extras) | Os mesmos termos do Gemini acima | Uso permitido pelos termos, desde que identificada como imagem de IA |
| `web/public/sprites/futebol/campo.webp` (campo com moldura, gols, propulsores, nebulosa e planeta; reduzido para 1920×1080) | Gemini, com etapa no Canva | Futebol espacial (treino e ao vivo), em /jogos | Gemini: os termos acima. Canva, termos de produtos de IA (atualizados em 30/11/2026), itens 2b e 2d: quem gera é dono da imagem, salvo se ela usar conteúdo da biblioteca do Canva, e pode usá-la para qualquer fim lícito; item 1b: proibido remover informações de procedência (metadados de IA) da imagem. https://www.canva.com/policies/ai-product-terms/ | Uso permitido pelos termos do Gemini, desde que identificada como imagem de IA. Uso de elementos da biblioteca do Canva não confirmado (ver abaixo) |
| `web/src/corrida/carros/*.bin` (carros 3D da corrida realista, ainda fora do site) | Imagens geradas no Canva; transformadas em 3D com o TRELLIS.2 Turbo (Voyager), versão do TRELLIS.2 da Microsoft, na página do Hugging Face `hugging-apps/trellis-2-turbo`, em 29 e 30/12/2026 | Corrida realista (página de teste) | Canva: os termos de produtos de IA citados acima. TRELLIS.2 e TRELLIS.2 Turbo: licença MIT, https://huggingface.co/microsoft/TRELLIS.2-4B e https://huggingface.co/voyager-so/TRELLIS.2-Turbo | Uso permitido pelos termos, desde que identificados como feitos com IA |

Jogadores, bola, nomes, placar, HUD, luzes, câmera e regras de todos os jogos são desenhados por código.

### Confirmado pelo mantenedor (11/12/2026)

1. **Gemini:** usado na conta pessoal do Google, plano grátis. Valem os Termos de Serviço do Google e a política de uso proibido de IA generativa citados acima.
2. **Canva no campo do Futebol:** o cenário foi gerado no Gemini; o Canva só editou a imagem.
3. **SpriteCook e Pixellab:** plano grátis. Os termos atuais das duas ferramentas permitem uso comercial no plano grátis, sem exigir crédito.

### Pontos em aberto

1. **Elementos da biblioteca do Canva no campo do Futebol.** Não se sabe se a edição no Canva colocou algum elemento da biblioteca. Se colocou, esse elemento segue a licença de conteúdo do Canva, e não os termos do Gemini. Para tirar a dúvida, basta comparar o campo com a imagem original do Gemini ou gerar o campo de novo só no Gemini.
2. **SpriteCook em 29/11/2026.** A página de preços atual diz que o uso comercial vale em todos os planos, inclusive o grátis; não há registro da versão da página na data em que a arte da Forca foi gerada.
3. **Direito autoral das imagens de IA.** A proteção de imagens geradas por IA ainda não é pacífica na lei brasileira (Lei nº 9.610/1998 protege criações humanas). Por isso estas imagens ficaram fora de LICENCA-ARTE.md. Quem quiser arte totalmente protegida pode trocá-las por arte desenhada pelo projeto.

Os termos das ferramentas mudam com o tempo. Ao gerar imagem nova, registrar aqui a ferramenta, o modelo, o plano e a data, e conferir os termos vigentes.

---

Desenvolvido por **QYUDEV.** — https://jacobbv.github.io
