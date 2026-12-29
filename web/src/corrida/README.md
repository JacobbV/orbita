# Corrida realista

- **Nas palavras do Jacó:** "um outro jogo como aquele, só que realista". Também no computador, com teclado.
- **Pergunta do protótipo:** dirigir é gostoso no computador e no celular (iPhone 11)?
- **Controles:** setas ou WASD, Espaço (freio de mão), C (câmera), R; no celular, volante e pedais.
- **Manter:** a direção aprovada em 28/12; a sensação de física realista; a derrapagem no freio de mão.
- **Evitar:** derrapar com um toque no volante; ficar preso na grama; carro pesado demais nas curvas; velocidade sem limite.
- **Como rodar:** `npm run teste:corrida` e abrir `web/dist-corrida/index.html`.

## Ajustes de direção
- Curva com raio de 55 m: cerca de 105 km/h acelerando.
- Máxima: cerca de 220 km/h. Ao virar rápido, o motor alivia sozinho.
- Aderência de carro de corrida (pneu e aerofólio): mais agarrado conforme a velocidade sobe.

## Corrida
- Seis carros, 3 voltas, contagem de 3 segundos. O jogador larga em último.
- Os adversários usam a mesma física do jogador, freiam antes das curvas, desviam e batem.
- Força dos adversários (palpite, ajustar depois de jogar): `habilidade` em `corrida.ts`, de 0,77 a 0,93.

## Etapas
1. Teste de fluidez (feito; 180 quadros por segundo no computador).
2. Direção (aprovada; não mexer sem pedir).
3. Primeira pista completa: Autódromo da Serra, 2,9 km (feita). Câmeras: Atrás, Longe e Frente.
4. Adversários (em teste) e carros 3D livres (modelo aguardando aprovação; o carro atual é provisório).
5. Telas.
6. Outras pistas, som e publicação.
