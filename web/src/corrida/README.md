# Órbita GP (corrida realista)

- **Nas palavras do Jacó:** "um outro jogo como aquele, só que realista". Também no computador, com teclado.
- **Pergunta do protótipo:** dirigir é gostoso no computador e no celular (iPhone 11)?
- **Controles:** setas ou WASD, Espaço (freio de mão), C ou 1 a 7 (câmera), M (som), P (pausa), R; no celular, volante e pedais.
- **Manter:** a direção aprovada em 28/12; a sensação de física realista; a derrapagem no freio de mão.
- **Evitar:** adversário batendo sem parar ("sem muita loucura"); derrapar com um toque no volante; ficar preso na grama; carro pesado demais nas curvas; velocidade sem limite.
- **Foco:** o computador recebe todas as melhorias; o celular fica com uma versão leve (decisão de 29/12). Melhorias por combos de categoria.
- **Como rodar:** `npm run teste:corrida` e abrir `web/dist-corrida/index.html`.

## Ajustes de direção
- Curva com raio de 55 m: cerca de 105 km/h acelerando.
- Máxima: cerca de 220 km/h. Ao virar rápido, o motor alivia sozinho.
- Aderência de carro de corrida (pneu e aerofólio): mais agarrado conforme a velocidade sobe.

- Freio de mão com velocidade solta a traseira (`solto` em `fisica.ts`): a derrapagem continua sozinha até o carro perder velocidade. Contraesterço segura um puxão curto. A direção sem freio de mão não mudou.

## Corrida
- Seis carros, 3 voltas, contagem de 3 segundos. Na corrida rápida, o jogador larga em último.
- Os adversários usam a mesma física do jogador e disputam o primeiro lugar: escolhem um lado para ultrapassar, fecham a porta na reta e às vezes dão um toque em quem está ao lado, com espera entre um toque e outro.
- Batida por impulso, com o peso dos carros e a distância até o centro: na lateral traseira o outro perde a traseira e roda; no meio, só empurra. O jogador balança, mas consegue segurar.
- Cada adversário reage à largada no seu tempo, segue pela sua fila no começo e erra uma ou outra freada.
- Batida forte tira a aderência dos dois carros por até 0,6 s: dá para jogar o outro para fora, e ser jogado.
- Níveis Fácil, Médio e Difícil: `NIVEIS` em `corrida.ts`. Cada piloto tem ritmo e agressividade próprios. Valores são palpite, ajustar depois de jogar.

## Corrida de verdade (combo 4)
- Três provas no menu: Corrida rápida (padrão), Com classificação e Campeonato.
- Vácuo: a até 32 m de quem vai à frente, na mesma faixa e acima de 80 km/h, o ar segura até metade e o carro embala mais (máxima até 14 km/h maior). Vale para os adversários. O painel avisa e o vento muda de som.
- Pneu: gasta pouco rodando, mais em curva forte e muito derrapando ou no freio de mão. No fim da vida perde 14% da aderência (`pneuGasto` em `fisica.ts`). A troca é nos boxes (combo 9). Com pneu novo e sem vácuo, a direção é a aprovada em 28/12.
- Classificação: uma volta sozinho, com 300 m para embalar. Os adversários fazem a volta deles ao mesmo tempo, sem aparecer, e a ordem dos tempos vira a largada.
- Campeonato: as cinco pistas na ordem de `circuitos.ts`, com 25, 18, 15, 12, 10 e 8 pontos. Fica guardado no aparelho entre uma etapa e outra (`campeonato.ts`). O nível não muda depois da primeira etapa.
- Todos os valores são palpite, ajustar depois de jogar.

## Telas
- Menu "Órbita GP" (nome provisório), pausa (P, Esc ou botão; sozinha ao sair da aba) e chegada com classificação, voltas e dica.
- Ajudas: Iniciante (linha guia e freio automático), Linha guia (padrão) e Sem ajudas. Nenhuma muda a direção aprovada.
- Pontos: por lugar (500 a 110), vezes o nível (1, 1,5 ou 2), mais 50 por volta sem sair do asfalto; Iniciante vale 80% e Sem ajudas 110%. Em `resultado.ts`.
- Recordes ficam só no aparelho. O ranking da turma entra com a publicação em Órbita > Jogos.

## Pistas e som
- Cinco pistas em `circuitos.ts`, cada uma com traçado, céu, luz, cor de filme, chão e plantas próprios: Autódromo da Serra (fim de tarde), Circuito do Sertão (sol alto), Circuito da Cidade (noite de chuva), Circuito do Litoral (beira-mar) e Serra da Neblina (manhã fechada). Nomes são sugestão.
- Cidade molhada: reflexo do asfalto, poças e chuva em `chuva.ts`; prédios com tijolo, vitrines e letreiros em `cenario.ts` e `texturas.ts`. A pista molhada precisa ser plana (`ondas: 0`). A chuva muda a aderência (combo 8).
- Imagem completa (computador): reflexo, clarão e cor de cinema (`cinema.ts`). Imagem leve (celular): sem esses três. Troca na pausa; se o computador ficar abaixo de 45 quadros por 3 segundos, o jogo passa sozinho para a leve.
- Recordes separados por pista.
- Motores gravados de carros de verdade (`gravados.ts`, trechos em `motores/`, preparados por `scripts/motores-gravados.py`): Perseu usa um Ferrari 360 V8 (o Maserati de antes soava como sirene); Andrômeda, um Mustang GT500 V8; Meteoro, um Mini Cooper S com turbo (ponto morto de Lotus Elise). Entre dois giros gravados, o jogo mistura os vizinhos. Qual ficou melhor, gravado ou criado, falta decidir: o botão "Motor" da pausa troca.
- Motores criados por código em `motores.ts`: uma explosão por cilindro, na ordem do motor, passando pelo escapamento. Perseu tem dez cilindros e grito agudo; Andrômeda, V8 grave; Meteoro, quatro cilindros com turbina. Vento, pneu, grama, batida e estouros são criados por código em `som.ts`. Volumes são palpite, ajustar depois de ouvir.
- À noite, todos os carros têm farol e lanterna (`farois.ts`): só o do jogador é luz de verdade, os outros são desenho somado, bem mais leve.

## Carros
- Marca própria "Orbe" (planeta com órbita). Os seis estão prontos: Perseu (Esportivo), Andrômeda (GT), Meteoro (Hatch), Kepler (Protótipo), Titã (SUV) e Aurora (Sedã). Trocar a cor não troca o modelo nem o jeito de dirigir.
- Cada carro nasceu de uma imagem aprovada (`etapa-6/ideias-de-carros.png` na pasta do projeto), virou 3D com o TRELLIS.2 Turbo e foi preparado por `scripts/carros-realistas.py`, com uma versão detalhada (perto) e uma simples (longe). Cerca de 0,7 MB por carro, em `carros/`.
- Medidas de placas, emblemas, faróis e lanternas de cada um em `carro3d.ts`; marca e placas em `identidade.ts`.
- No menu e na chegada, arrastar com o mouse ou o dedo gira o carro; a roda do mouse aproxima.

## Carro de perto (combo 5)
- Câmera de dentro (tecla 7), em `cabine.ts`: volante com as mãos, conta-giros, marcha, velocidade, pneu e luzes de troca. O capô e os espelhos de fora são do próprio carro. O painel é igual nos três.
- Retrovisor de verdade na imagem completa, desenhado um quadro sim e outro não. Na imagem leve ele não mostra a pista.
- De dentro, o som fica abafado.
- Verniz na pintura (só no carro perto da câmera) e vidros que refletem o céu, em `carro3d.ts`.
- Disco de freio vermelho depois de freada forte (`criarDiscos` em `sentir.ts`). Faísca na mureta e entre carros, e fogo no escapamento ao trocar de marcha ou tirar o pé, em `fogo.ts`.
- Nada disso muda a direção.

## Replay e modo foto (combo 6)
- A corrida é gravada enquanto acontece (`replay.ts`): 30 vezes por segundo, só na memória, até 6 segundos depois da chegada. Sair da página apaga. A classificação não é gravada.
- "Ver o replay" na chegada e "Replay" na pausa. Câmeras de TV na beira da pista (`tv.ts`) e as sete do jogo, em qualquer um dos seis carros, em três velocidades. "Próximo lance" pula para ultrapassagens e batidas, marcadas na linha do tempo.
- Teclas do replay: Espaço toca ou para, setas pulam 5 segundos, V velocidade, C câmera, N carro, L próximo lance, F foto, Esc sai.
- Modo foto, na pausa ou no replay: arrastar gira, a rodinha aproxima, W A S D anda, Q e E mudam a altura, H esconde o painel. Lente, inclinação e, no computador, fundo desfocado (soma de 48 imagens da cena parada). A foto sai em JPEG com 2560 pixels no lado maior.
- Nada disso muda a direção.

## Pistas mais ricas (combo 7)
- Autódromo (`autodromo.ts`): arquibancadas na reta e em três curvas, torcida, garagens, bandeiras, painéis de marcas inventadas, área de brita, pneus empilhados e balões. A brita é só desenho: segura como a grama.
- Boxes à direita da reta (`boxes.ts`): entrada, faixa de rolagem, seis vagas pintadas e saída. O asfalto de lá vale como pista. A parada está no combo 9.
- Curvas inclinadas em quatro pistas (lista em `circuitos.ts` e `pista.ts`): de 10% a 14%, com 60 metros para ir de plana a tombada. O carro ganha até 11% de aderência nelas e é puxado para o lado de baixo. A Cidade fica plana, porque o reflexo do asfalto molhado exige.
- Asfalto com relevo e remendos (só na pista seca), marcas de largada no chão, árvores e capim ao vento.

## Jeito de cada carro e chuva (combo 8)
- `JEITOS` em `fisica.ts`: peso, potência, marchas, curva, freio, traseira e gasto de pneu. O Perseu é a direção aprovada, sem mudança. Andrômeda: mais reta, freia antes, gasta mais pneu. Meteoro: menos reta, mais curva e freio. Um teste garante que as voltas ficam a menos de 4% umas das outras.
- Barrinhas no menu mostram reta, arranque, curva e freio. Os adversários usam o jeito do carro deles.
- Pista molhada (só a Cidade): 13% menos aderência e freada mais longa. Acelerar fundo com o volante virado solta um pouco a traseira.

## Parada nos boxes (combo 9)
- Prova "Corrida longa": 8 voltas, pneu gastando 2,6 vezes mais e uma parada obrigatória; sem ela, 30 segundos a mais no tempo. Recordes separados.
- Entrada à direita, no começo da reta. O limitador segura em 60 km/h; na vaga azul o carro para sozinho, a equipe troca os quatro pneus em 3,4 segundos (`mecanicos.ts`) e o gasto zera. Nas outras provas a parada também funciona, mas não é preciso.
- Cada adversário para uma vez, em voltas diferentes. O replay mostra a troca.

## Borrão e lataria (combo 10)
- `borrao.ts`: só na imagem completa. Usa a profundidade da imagem para saber quanto cada ponto andou na tela. O carro seguido fica nítido, a pista risca e as rodas borram girando. O risco é igual em telas de 60 ou de 180 quadros e some na pausa, na foto e nos cortes de câmera. O botão "Borrão" da pausa desliga; quem pede menos movimento no aparelho já começa sem ele.
- `carros-realistas.py`: onde a chapa é lisa, o relevo é alisado para tirar os amassados do modelo; perto de vincos e frestas fica o original. Manchas pequenas na pintura saem. A forma de perto passou de 9,5 mil para 16 mil triângulos por metade.
- Na câmera de dentro, o capô não aparece mais: sobravam lascas dele na frente do vidro.

## Velocímetro e marcha na mão (combo 11)
- `painel.ts`: velocímetro e conta-giros de ponteiro. As luzes acendem em amarelo chegando na hora, verde na hora certa e vermelho depois.
- Marcha automática (padrão, sem mudança) ou manual, escolhida no menu. E ou L sobe, Q ou K desce; no celular, botões + e −.
- `trocarMarcha` em `fisica.ts`: na faixa verde a troca corta a força por 0,08 s e dá 6% de força extra por meio segundo. Cedo ou tarde corta 0,24 s, e marcha alta em giro baixo deixa o motor fraco. No limite do giro o motor corta. Reduzir rápido demais é recusado. Trocar sempre na hora certa ganha por pouco do automático (teste garante menos de 4% em uma arrancada).

## Peso, gráfico e estrago (combo 12)
- `sombra.ts`: duas sombras no computador, uma nítida em volta do carro e uma larga refeita a cada dois quadros. Sombra, espelhos e reflexos desenham a versão simples dos carros (camadas 0 e 2) e pulam capim e público (camada 1).
- `nitidez.ts`: a nitidez desce um degrau quando os quadros ficam abaixo de 52 e volta quando sobra folga. No fim dos degraus entra a imagem leve e, por último, saem as sombras.
- `reflexo.ts`: a pista em volta aparece na lataria e nos vidros, uma face do cubo por quadro. `cantos.ts`: sombra suave onde as superfícies se encontram. Relevo e aspereza de prédios, terra, brita e asfalto saem dos próprios desenhos (`relevoDe`, `asperezaDe`).
- `estrago.ts` e `pecas.ts`: batida leve risca, forte amassa e solta para-choque, espelho e saia, que ficam no asfalto. `estragoDaPista.ts`: mureta amassada, pneus da barreira espalhados, terra e mato no asfalto. É só aparência: a direção não muda. Recomeçar limpa tudo; a parada nos boxes conserta o carro.
- Peso medido em triângulos por quadro, em um ponto da reta: Cidade de 1,26 milhão para cerca de 0,95 milhão, já com os reflexos novos na lataria.

## Rodas
- Feitas por código em `roda3d.ts`, uma por modelo: pneu com sulcos e letras, aro com raios, disco furado e pinça que não gira. As rodas que vinham nos modelos 3D eram tortas de perto e saíram dos arquivos.
- Com o carro parado, virar o volante só mexe as rodas (antes o carro andava um pouco de lado).

## Etapas
1. Teste de fluidez (feito; 180 quadros por segundo no computador).
2. Direção (aprovada; não mexer sem pedir).
3. Primeira pista completa: Autódromo da Serra, 2,9 km (feita). Câmeras: Atrás, Longe, Capô, De lado, De frente, Roda e Dentro.
4. Adversários e carros 3D (aprovada).
5. Telas (aprovada).
6. Identidade dos carros (feita), pistas e sons (em teste). Combo 1: câmeras, luzes, som por carro, batida e cavalo de pau (em teste). Combo 2: cidade molhada e duas pistas novas (em teste). Combo 3: suspensão, câmera que treme, fumaça, poeira, respingo e marca de pneu, em `sentir.ts` e `rastros.ts` (em teste; só desenho, a direção não mudou). Combo 4: corrida de verdade (em teste). Combo 5: carro de perto (em teste). Combo 6: replay e modo foto (em teste). Combo 7: pistas mais ricas e rodas novas (em teste). Combo 8: jeito de cada carro e chuva (em teste). Combo 9: parada nos boxes (em teste). Combo 10: borrão de movimento e lataria lisa (em teste). Combo 11: velocímetro e marcha na mão (em teste). Combo 12: peso, gráfico e estrago (em teste). As próximas ideias ficam na lista de ideias do projeto. Carros novos em 3D: três de seis. Depois: ranking e publicação.

## Noite de chuva, traçado e nomes (combo 13)
- **Anéis pretos nas luzes:** a borda de baixo do feixe fazia raiz de número negativo e pintava preto. Só aparece em placa de vídeo de verdade; conferir no computador do Jacó.
- **Asfalto molhado:** fora da poça o reflexo é borrado e liso, sem grão; o espelho ganhou suavização contra o pisca-pisca.
- **Gotas na lataria** (`GOTAS` em `carro3d.ts`): nascem, crescem e escorrem; só no computador e de perto.
- **Traçado** (`tracado.ts`): caminho de menor curva que cabe na pista, com velocidade segura calculada de trás para a frente. A linha guia mostra setas com cor gradual. Os adversários ainda usam a linha antiga (`linhaIdeal`), para não mudar a dificuldade.
- **Mundo Órbita GP** (nomes aprovados em 29/12): Orbe (Perseu e Kepler), Bravanti (Andrômeda), Nokari (Meteoro), Dromak (Titã), Valtorre (Aurora); pneus Aderon; classes Galáxia (Kepler), Estelar, Cometa e Colosso (Titã); cada pista tem sua terra; pilotos com sobrenome nas tabelas.

## Pneu quente e suspensão por roda (combo 14)
- **Temperatura** (`pneu.ts`): cada pneu tem a sua, em °C. Curva esquenta o lado de fora, freada esquenta a frente, escorregar esquenta muito; vento e chuva esfriam. Faixa boa de 72 a 108 °C (pneu de chuva: 42 a 78). Frio perde até 7% da aderência e fervendo até 10%; o volante alivia junto, para o carro abrir a curva em vez de rodar. Larga a 45 °C e chega à faixa boa na primeira volta. Vale também para os adversários. Os números são palpite.
- **Suspensão** (`sentir.ts`): uma mola por roda. A carroceria é o plano apoiado nas quatro, cada roda sobe e desce com o chão embaixo dela e a de trás sente o calombo depois da frente. Só desenho; o peso que passa para o lado de fora entra na conta do pneu.
- **Painel:** quatro pneus coloridos (azul frio, verde bom, amarelo quente, vermelho demais) e a média em graus, também no painel de dentro. O replay guarda a temperatura.
- **Sem placa de vídeo** (`semPlaca` em `nitidez.ts`): o menu avisa e a página já abre na versão leve. **Capa:** fica na tela até clicar em Iniciar; `capa.jpg` é a prévia do link e `capa-grande.jpg`, a tela.

## Kepler, Titã e Aurora
- O Kepler anda bem mais que os outros, então quem corre com ele enfrenta cinco Keplers (`DA_GALAXIA` em `teste.ts`). Nas outras corridas a grade tem um carro de cada modelo.
- Kepler e Titã vieram do 3D com as rodas grudadas: `GRUDADAS`, em `scripts/carros-realistas.py`, diz onde cortar. A imagem do Aurora era cinza e foi pintada de azul antes do 3D, para separar tinta de vidro e borracha.
- Motores gravados: Kepler, Maserati GranTurismo V8; Titã, Camaro 1974 V8; Aurora, Golf GTI (ponto morto de BMW M6). As gravações vão até giro mais baixo que o do jogo, e acima disso o som é acelerado. Falta ouvir.

## Conta, amigos e ranking
- **Duas versões:** `npm run teste:corrida` gera a página de teste, sem internet. `npm run nuvem:corrida` gera a do endereço próprio, com o Firebase (projeto `orbita-gp`, plano grátis). A ação `orbita-gp.yml` testa e publica essa.
- **Conta** (`conta.ts`, `nuvem.ts`): entra com o Google. O jogo salvo sobe 3 s depois de cada mudança.
- **Dois aparelhos** (`salvo.ts`): cada gravação sobe uma versão, então um aparelho atrasado não apaga o outro. Se os dois mudaram, fica o que tem mais pontos.
- **Amigos:** código de 6 letras e números. Só vira amizade quando o outro aceita. O ranking compara só amigos.
- **O que os outros veem:** apelido, número, cor e resultados. O e-mail não é guardado no banco. "Apagar minha conta" apaga tudo.
- **Regras** (`firebase/firestore.rules`), conferidas por `firebase/regras.mjs`.
- **Limite conhecido:** os resultados são contados no aparelho, então quem entende de programação consegue inventar pontos.

## Carreira e garagem
- **Créditos** (`carreira.ts`): cada corrida paga pelo lugar, pelo nível dos adversários e pelas voltas limpas. A corrida longa paga 2,6 vezes; o campeonato tem prêmio no fim. Quem já tinha pontos começa com 5 créditos por ponto.
- **Carros:** o Meteoro é o primeiro. Titã 9.000 e Perseu 14.000 pedem nível 2; Aurora 20.000, nível 3; Andrômeda 28.000, nível 4; Kepler 60.000, nível 6 (preços são palpite). "Experimentar" deixa correr com um carro que ainda não é seu, sem prêmio.
- **Oficina:** motor, freio e pneu, três estágios cada; o último pede nível 5. Mudam a física do carro de verdade. Sem oficina, a direção continua a mesma de antes.
- **Pintura:** 1.200 cada uma, comprada uma vez por carro.
- **Palpite:** todos os preços e prêmios.

## Menu em quadros e pistas em órbita
- **Entrada** (`menu.ts`, `teste.html`): quadros para as quatro provas, garagem, perfil e opções, com o carro em 3D ao lado. As fotos em `menu/` são do próprio jogo.
- **Pistas em órbita:** a escolhida fica no centro. A pista em 3D só é montada 0,28 s depois de parar de girar. No campeonato a etapa vem travada.
- **Perfil** (`perfil.ts`): apelido, número, cor, nível e títulos, guardados só no aparelho. Os pontos das corridas viram nível: 1.000 para o 2, depois 1.500, 2.000... Quem já tinha recordes não começa do zero.
- **Sons** (`sonsDoMenu.ts`): criados por código, com volume próprio; o botão Som também os desliga.
- **Teclado:** setas, Enter e Esc. Na órbita, esquerda e direita giram as pistas.
- **Palpite:** volume dos toques e pontos por nível. **Não testado de ouvido.**

## Clima da Cidade e luz da noite (combo 15)
- **Clima** (`clima.ts`): seco com lua, chuva fraca, média (a original) e muito forte. Muda aderência, freio, poças, neblina, respingo, som e recordes, que são separados. No campeonato é sempre a média.
- **Poças:** o desenho e a física usam a mesma tabela, então a poça que se vê é a que faz o carro boiar.
- **Aquaplanagem** (`boia`): precisa de poça e de velocidade, acima de 180, 144 e 112 km/h conforme a chuva. O volante e o freio quase somem; tirar o pé devolve. **Freio travando** (`trava`): segurar o freio fundo trava a roda da frente; dar toques evita. **Pé fundo na curva** solta a traseira, cada vez mais.
- **Luz com dono:** na chuva não existe mais luz de lua. Os três postes mais perto do carro (`postes.ts`) iluminam e fazem sombra de verdade. No seco a lua aparece no céu e a luz vem dela.
- **Faróis e lanternas:** o brilho tem a forma da lâmpada e só se espalha de longe. A lanterna ilumina o asfalto atrás do carro.
- **Raios** (`tempestade.ts`): na chuva muito forte, um a cada 7 a 18 s, com até dois lampejos e o trovão depois. Quem pede menos movimento no aparelho vê um clarão fraco.
- **Gotas:** maiores e mais calmas; longe da câmera somem em vez de piscar. Não há gota no para-brisa visto de dentro.
- Números de boiar, travar e soltar a traseira são palpite: ajustar depois de o Jacó correr.
