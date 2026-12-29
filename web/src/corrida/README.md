# Corrida realista

- **Nas palavras do Jacó:** "um outro jogo como aquele, só que realista". Também no computador, com teclado.
- **Pergunta do protótipo:** dirigir é gostoso no computador e no celular (iPhone 11)?
- **Controles:** setas ou WASD, Espaço (freio de mão), C (câmera), M (som), P (pausa), R; no celular, volante e pedais.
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

## Telas
- Menu "GP Órbita" (nome ainda é sugestão), pausa (P, Esc ou botão; sozinha ao sair da aba) e chegada com classificação, voltas e dica.
- Ajudas: Iniciante (linha guia e freio automático), Linha guia (padrão) e Sem ajudas. Nenhuma muda a direção aprovada.
- Pontos: por lugar (500 a 110), vezes o nível (1, 1,5 ou 2), mais 50 por volta sem sair do asfalto; Iniciante vale 80% e Sem ajudas 110%. Em `resultado.ts`.
- Recordes ficam só no aparelho. O ranking da turma entra com a publicação em Órbita > Jogos.

## Pistas e som
- Três pistas em `circuitos.ts`, cada uma com traçado, céu, luz, chão e plantas próprios: Autódromo da Serra (2,9 km, fim de tarde), Circuito do Sertão (3,8 km, sol alto) e Circuito da Cidade (2,7 km, noite com postes, prédios e farol). Nomes são sugestão.
- Recordes separados por pista.
- Sons criados por código em `som.ts`: motor pelo giro, adversário mais perto, vento, pneu, grama, mureta, batida e contagem. Liga e desliga na tela ou na tecla M. Volumes são palpite, ajustar depois de ouvir.

## Carros
- Marca própria "Orbe" (planeta com órbita). Prontos: Perseu (Esportivo), Andrômeda (GT) e Meteoro (Hatch). Faltam Protótipo, SUV e Sedã. Nomes são sugestão. Trocar a cor não troca o modelo nem a direção.
- Cada carro nasceu de uma imagem aprovada (`etapa-6/ideias-de-carros.png` na pasta do projeto), virou 3D com o TRELLIS.2 Turbo e foi preparado por `scripts/carros-realistas.py`, com uma versão detalhada (perto) e uma simples (longe). Cerca de 0,9 MB por carro, em `carros/`.
- Medidas de placas, emblemas, faróis e lanternas de cada um em `carro3d.ts`; marca e placas em `identidade.ts`.
- No menu e na chegada, arrastar com o mouse ou o dedo gira o carro; a roda do mouse aproxima.

## Etapas
1. Teste de fluidez (feito; 180 quadros por segundo no computador).
2. Direção (aprovada; não mexer sem pedir).
3. Primeira pista completa: Autódromo da Serra, 2,9 km (feita). Câmeras: Atrás, Longe e Frente.
4. Adversários e carros 3D (aprovada).
5. Telas (aprovada).
6. Identidade dos carros (feita), três pistas e sons (em teste). Carros novos em 3D: três de seis. Depois: ranking e publicação.
