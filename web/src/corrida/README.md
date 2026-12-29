# Corrida realista

- **Nas palavras do Jacó:** "um outro jogo como aquele, só que realista". Também no computador, com teclado.
- **Pergunta do protótipo:** dirigir é gostoso no computador e no celular (iPhone 11)?
- **Controles:** setas ou WASD, Espaço (freio de mão), C (câmera), R; no celular, volante e pedais.
- **Manter:** a direção aprovada em 28/12; a sensação de física realista; a derrapagem no freio de mão.
- **Evitar:** adversário batendo sem parar ("sem muita loucura"); derrapar com um toque no volante; ficar preso na grama; carro pesado demais nas curvas; velocidade sem limite.
- **Como rodar:** `npm run teste:corrida` e abrir `web/dist-corrida/index.html`.

## Ajustes de direção
- Curva com raio de 55 m: cerca de 105 km/h acelerando.
- Máxima: cerca de 220 km/h. Ao virar rápido, o motor alivia sozinho.
- Aderência de carro de corrida (pneu e aerofólio): mais agarrado conforme a velocidade sobe.

## Corrida
- Seis carros, 3 voltas, contagem de 3 segundos. O jogador larga em último.
- Os adversários usam a mesma física do jogador e disputam o primeiro lugar: escolhem um lado para ultrapassar, fecham a porta na reta e às vezes dão um toque em quem está ao lado, com espera entre um toque e outro.
- Batida forte tira a aderência dos dois carros por até 0,6 s: dá para jogar o outro para fora, e ser jogado.
- Níveis Fácil, Médio e Difícil: `NIVEIS` em `corrida.ts`. Cada piloto tem ritmo e agressividade próprios. Valores são palpite, ajustar depois de jogar.

## Carros
- Quatro estilos (Esportivo, GT, Hatch, Protótipo) em `carro3d.ts`, todos a partir do mesmo modelo livre. Por enquanto mudam só a aparência, não a direção.
- `modelo.bin` é gerado por `scripts/carro-realista.mjs`, com uma versão detalhada (perto) e uma simples (longe).

## Etapas
1. Teste de fluidez (feito; 180 quadros por segundo no computador).
2. Direção (aprovada; não mexer sem pedir).
3. Primeira pista completa: Autódromo da Serra, 2,9 km (feita). Câmeras: Atrás, Longe e Frente.
4. Adversários e carros 3D (em teste; o visual do carro foi aprovado em 28/12).
5. Telas.
6. Outras pistas, som e publicação.
