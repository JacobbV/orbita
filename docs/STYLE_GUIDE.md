# Guia de estilo visual da Órbita

Direção de arte para os jogos e para a escola virtual. Toda a arte é original do projeto (todos os direitos reservados, veja `LICENCA-ARTE.md`) e desenhada por código ou por spritesheets próprios.

## Dois níveis de densidade

### 1. Super 16-bit (base da plataforma)
Usado em: Escola virtual, Caça-bugs, Forca do código, Futebol espacial e Impostor na nave.
- Resolução base dos jogos: **480×270** (`web/src/lib/pixelArt/canvas.ts`). A escola mantém tile de 16 px.
- 4 a 5 tons por material, com mudança de matiz: sombras puxam para o índigo `#1b1530`, brilhos para o amarelo quente `#fef08a` ou ciano claro `#a5f3fc`. Sem preto puro e sem blur.
- Contorno escuro `#1b1530` em volta de personagens e objetos; luz vinda do alto à esquerda.
- Personagens: de 16×24 a 24×32 px, com as cores do Hangar (cabelo, pele, camisa). Sombra de contato dura, colada nos pés.
- Iluminação 2D em degraus (halos, feixes de porta, vinheta), sem degradê suave.
- HUD chanfrada: miolo escuro, borda índigo `#2a3160`, rebites ciano nos cantos.

### 2. Hi-Bit (jogos sem boneco)
Usado em: Memória galáctica, Caça-palavras e Xadrez espacial, e em cartas, emblemas, peças e ícones.
- 5 a 6 tons, dithering refinado, molduras metálicas e espaciais ornamentadas.
- Mesma paleta e mesmo contorno do nível 1, para não destoar do resto.

## Regras globais
- Pixel nítido: `imageSmoothingEnabled = false`, `image-rendering: pixelated`, `shape-rendering="crispEdges"` e coordenadas inteiras.
- Camadas estáticas (cenário) desenhadas uma vez em canvas fora da tela. Partículas num pool pequeno, sem alocar por quadro.
- Não alterar: motores em `lib/*.ts` (passo fixo 1/60 s, sorteio com semente, Realtime), Hangar e avatares 48×56, as 20 medalhas, as fontes (Press Start 2P, Inter, JetBrains Mono) e as regras de produto (jogos sem XP nem nota, apenas apelidos, texto em português do Brasil).
- Paleta oficial: `web/src/styles/tokens.css`, espelhada em `web/src/lib/pixelArt/paleta.ts`.

## Módulo compartilhado `web/src/lib/pixelArt/`
| Arquivo | O que faz |
| --- | --- |
| `paleta.ts` | Tokens, `sombra`, `luz`, `rampa` e paleta de cada jogo |
| `canvas.ts` | 480×270, camada fora da tela, sorteio fixo, estrelas em parallax, cache de spritesheets |
| `iluminacao.ts` | Sombra de contato, halo, vinheta, feixe de porta |
| `particulas.ts` | Pool de partículas e tremor de tela |
| `hudPixel.ts` | Moldura chanfrada, corações, barra segmentada |
| `previas/` | Prévias isoladas para aprovação (não entram no jogo) |

## Peso e desempenho
- Meta: 60 fps no celular simples e site leve no GitHub Pages (que também serve o Pyodide).
- Spritesheets PNG, se usados, ficam em `public/sprites/` com paleta indexada e compressão máxima, somados a no máximo algumas centenas de KB por jogo.
- O Realtime dos jogos ao vivo manda cerca de 10 a 15 mensagens por segundo: a arte não pode disputar CPU com ele.

## Fluxo de aprovação
Cada jogo ganha primeiro uma prévia isolada (`previas/`), vista e aprovada pelo professor. Só depois o jogo no ar é trocado, em um PR pequeno por jogo.

## Ordem
1. Forca do código 2. Caça-bugs 3. Escola virtual 4. Impostor 5. Futebol 6. Xadrez 7. Memória e Caça-palavras.
