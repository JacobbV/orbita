# Roteiro do Órbita

Lista viva do que já foi feito, do que falta e das ideias novas. Atualizada a cada etapa. A visão completa e as fases estão em [PROJETO.md](PROJETO.md).

Legenda: `[x]` feito · `[ ]` falta · 💡 ideia (ainda não decidida)

## Situação em 12/12/2026

- No ar tudo o que foi mergeado até o PR #77. Nenhum PR aberto.
- Fases 1, 2, 3 e 4 do PROJETO.md prontas. Fase 5 (Java, C e C++ com servidor) não começou.
- Além das fases: Modo Ninja, apelidos, Hangar novo, loja com moedas, ranking opcional por apelido, mapa da disciplina em galáxia, escola virtual com colegas e chat, 8 jogos, partidas ao vivo e chefe da unidade (C1 e C2).
- Em andamento: Impostor com a escola de cenário; futebol ao vivo mais liso.
- Maior pendência: teste real com contas de aluno e professor no celular, e teste do chat geral com dois aparelhos antes de liberar aos alunos.

## Fase 1: login, aprovação e liberação de aulas (no ar)

Site: https://jacobbv.github.io/orbita/

### Feito

- [x] Base do site (Vite + React + TypeScript), tema galáxia e rodapé de créditos QYUDEV.
- [x] Banco no Supabase com regras de acesso (RLS) em todas as tabelas.
- [x] Cadastro só com e-mail `@academico.ifpb.edu.br`, confirmação por e-mail e recuperação de senha.
- [x] Campo obrigatório "Quem é você" (nome, turma, turno) no pedido de acesso.
- [x] Aprovação e recusa de alunos pelo professor, com motivo opcional e até 3 tentativas por turma.
- [x] Ponte de comando do aluno: aulas liberadas da turma, com links.
- [x] Painel do professor: pedidos, aulas (unidades, títulos, links, liberar e bloquear por turma) e turmas.
- [x] Testes do banco (pgTAP), da interface (Vitest) e de ponta a ponta (Playwright), rodando no GitHub a cada PR.
- [x] Publicação automática no GitHub Pages e migrations no Supabase da nuvem a cada merge na `main` (PRs #1 a #3).
- [x] Conta de professor criada.
- [x] Saudação "Olá, Prof. Jacó." (PR #4).
- [x] E-mails de confirmação, senha nova e troca de e-mail em português, com imagem do Órbita (PR #5).
- [x] Slides HTML das aulas no armazenamento privado (PR #6):
  - um arquivo `.html` por aula, enviado pelo painel, um por vez ou vários de uma vez pelo nome (`ALG_U1_A2.html`);
  - aluno abre só os slides das aulas liberadas para a turma dele, em tela própria com tela cheia;
  - professor abre qualquer slide a qualquer hora (modo apresentação).

### Proteção e apresentação dos slides (PR #7, no ar em 22/11)

- [x] Botões dos slides (Iniciar, Anterior, Próximo e setas) funcionando dentro do site.
- [x] Botão "▶ Apresentar" em cada aula com slides no painel, à vista mesmo com a aula bloqueada (dar aula antes de liberar).
- [x] Barreiras contra salvar os slides: sem botão direito, Ctrl+S, Ctrl+P, Ctrl+U, arrastar ou selecionar; impressão em branco.
- [x] Marca-d'água com nome completo e e-mail do aluno por cima do slide (o professor apresenta sem ela).
- [x] Envio em lote escolhendo a pasta inteira (com as subpastas das unidades).
- [x] Aviso que barra arquivo de outra disciplina no envio em lote (ex.: `DAW_...` com Algoritmos escolhido).

### Falta

- [ ] Enviar os slides de Algoritmos (24) e de Desenvolvimento Web (24) pelo painel publicado.
- [ ] Teste real com uma conta de aluno: cadastro, aprovação, aula liberada e slides.
- [ ] Slides de Fundamentos (ainda não feitos).

### Limites conhecidos

- Print de tela, foto com o celular e ferramentas de desenvolvedor do navegador não podem ser bloqueados por um site. A marca-d'água identifica de quem veio uma cópia.

## Fases 2 e 3: gamificação e laboratório (no ar)

PRs #8, #9 e #10 no ar em 22/11.

- [x] Banco da gamificação e do laboratório, com testes (patentes, XP, medalhas, avatares, exercícios, testes ocultos e secretos, entregas).
- [x] Licença da arte original (todos os direitos reservados).
- [x] XP e patente na ponte do aluno, com aviso de conquista ao abrir uma aula.
- [x] Hangar: aluno e professor montam o boneco, com peças trancadas por XP.
- [x] Botão "Ver como aluno" no painel (aba Turmas), com a marca-d'água de exemplo nos slides.
- [x] Painel do professor: boneco do professor na ponte dos alunos, XP da turma e XP por participação (1 a 100 por vez, com motivo).
- [x] Medalhas na tela: arte própria em pixel art, últimas ganhas na ponte e página com as ganhas e as que faltam.
- [x] 20 tipos de medalha: estudo (redondas), código (losango), especiais (escudo) e a série da cobra para Python (Cobrinha, Ninho de Cobras, Cobra Criada, Encantador de Serpentes).
- [x] Medalhas de outras linguagens (29 no total): série do vaga-lume para JavaScript (Vaga-lume, Pote de Vaga-lumes, Lanterna Viva, Noite de Vaga-lumes), série do joão-de-barro para HTML e CSS (João-de-barro, Casa de Barro, Mestre de Obras, Casa Pintada) e Poliglota (acertou nas 3 linguagens).
- [x] Arte original em pixel art aprovada (46 peças, aluno e professor).
- [x] Laboratório: editor de código e botões Rodar e Testar em Python, no navegador.
- [x] Laboratório: professor cria, edita e remove exercícios no painel, com testes visíveis, ocultos e secretos e saídas preenchidas pela solução.
- [x] Laboratório: Entregar (XP na hora, "a confirmar") e reconferência do professor com testes secretos.
- [x] Correção: remover aula ou exercício que já deu XP não falha mais; o XP fica com o aluno.
- [x] Laboratório de JavaScript (console.log, input() e prompt()) e de HTML e CSS (prévia ao vivo e testes por consulta: texto, propriedade CSS, atributo e contagem).
- [x] Relatório do professor: nota de cada aluno por exercício, tentativas, código de cada entrega e planilha (CSV).
- [x] Revisão final: maiúsculas acentuadas (Á, É, Ó...) inteiras nos selos em pixel, com fonte derivada da Press Start 2P (OFL).

## Modo Ninja e apelidos (PR #11, no ar)

- [x] Apelidos só por sorteio: nome + adjetivo de listas aprovadas (294 nomes, 155 adjetivos, mais de 45 mil combinações), com concordância de gênero e sem repetição entre contas. Não há campo para digitar.
- [x] Aluno sorteia na ponte (cartão aparece enquanto não tem apelido) e troca no Hangar.
- [x] Professor vê o apelido ao lado do nome (pedidos, XP da turma e relatório) e pode sortear outro ou apagar.
- [x] Apelido do professor no cartão "Comandante da nave".
- [x] Modo Ninja: botão no boneco do professor; ponte de qualquer turma com todas as aulas abertas, todas as medalhas acesas, exercícios para testar sem entregar e sem XP. Faixa no topo com "Sair do modo Ninja".
- [x] Boneco ninja separado, montado no Hangar ninja com qualquer peça e 5 peças só dele (capuz, máscara, traje, faixa e estrela).

## Melhorias da aula e dos exercícios (no ar)

Plano completo em /mnt/project-files/ideias-novembro/PLANO-aula-escola-e-correcoes.md. Ordem: 1 correções do exercício, 2 tela de aula, 3 provas (Fase 4), 4 Hangar novo, 5 escola virtual.

### Bloco 1: correções do exercício

- [x] Tela de exercício estilo IDE: o botão Testar sai e o Rodar mostra a saída num terminal; o `input()` pede a resposta no próprio terminal (Python e JavaScript). Terminando o programa, os testes rodam sozinhos.
- [x] Entregar sempre visível, com a pergunta "Deseja realmente entregar?" (depois de entregue não dá para desfazer nem mudar).
- [x] Entrega única por exercício, regra no banco. O professor pode devolver para o aluno refazer.
- [x] Aba "Entregas" no painel: turma, aula, exercício e aluno; abre o código, roda todos os testes (inclusive secretos), ajusta a nota, comenta e devolve.
- [x] Ponte do aluno mostra se o exercício foi entregue, corrigido (com a nota) ou devolvido; a tela do exercício mostra nota e comentário do professor.
- [x] Tripulação: grade com o boneco de cada aluno da turma; clicar abre o perfil (patente, XP, medalhas, últimas entregas).
- [x] Bloco 1 mergeado (PR #12).
- [ ] Falta: conferir no site publicado com conta de aluno.

### Bloco 2: tela da aula

- [x] Página da aula (`/aula/:id`): slides em cima, cartões "Nesta aula" e "Exercícios" na lateral (embaixo dos slides no celular), apostila em HTML e áudio da aula. A ponte tem um só botão "Abrir a aula".
- [x] Professor escreve até 5 tópicos por aula e envia apostila (.html) e áudio (.mp3), um a um ou em lote pelo nome (`ALG_U4_A2_apostila.html`, `ALG_U4_A2_audio.mp3`).
- [x] Mesmas barreiras dos slides na apostila (sem salvar, marca-d'água com o nome do aluno). O áudio só baixa quando o aluno pede e não oferece download.
- [x] 10 XP por ouvir o áudio até o fim, uma vez por aula.
- [ ] Falta: conferir o peso do áudio no tráfego do Supabase gratuito quando houver áudios reais (um de 12 min com qualidade de voz fica perto de 3 MB).

### Ajustes dos exercícios e dos slides (PR #18, no ar)

- [x] Conferência flexível da saída, padrão em todos os exercícios: contam os números e as palavras que vieram da entrada do teste (mais as palavras que o professor marcar), na ordem. Texto em volta, aspas, colchetes, vírgulas, dois-pontos, maiúsculas, acentos e espaços não contam. O professor escolhe por exercício: só os valores, texto flexível ou texto exato. Vale para testes visíveis, ocultos e secretos, reconferência e provas. Exercícios antigos passam para "só os valores"; entregas e notas já guardadas não mudam.
- [x] Caixa do enunciado separada do título, com a explicação de como o site confere. No erro, mostra o que foi comparado.
- [x] Aba Aulas do painel: setas para recolher as unidades; só a atual (última com aula liberada) começa aberta; botão para abrir ou fechar todas.
- [x] Slides: botão "Editar" que vem dentro do arquivo some para o aluno (continua para o professor); sem reenviar os slides.
- [x] Slides: marcador de página ("Parei aqui") para professor e aluno, guardado no banco; ao abrir, oferece continuar do slide marcado.
- [x] Slides: lápis, marca-texto, borracha, desfazer e limpar tela, com salvamento automático por pessoa.
- [x] Dicas aos poucos, diferença da saída e erros em português (PR #26).
- [ ] Outras ideias para os exercícios, ainda sem construir: ver a lista no corpo do PR #18.

### Próximos blocos

- [x] Bloco 3: Fase 4 (provas), no ar (PRs #13 e #14).
- [x] Bloco 4: Hangar novo (PR #16, no ar):
  - arte aprovada em 27/11: base feminina e masculina, 3 alturas e 4 tipos de corpo (24 combinações); no feminino, cintura fina, leve marcação do peito, queixo afilado e cílios;
  - farda do IF sem logotipo (camisa branca com mangas e gola verdes, calça jeans azul ou preta, tênis preto ou branco);
  - peças novas: rostos, barbas, cabelos (moicano punk, black power, tranças...), cores com degradê e "escolher minha cor", tons de pele, partes de cima, de baixo, calçados e acessórios de cabeça, rosto e corpo;
  - tela nova com abas e grupos, bolinhas de cor, quadradinhos só com a peça e o boneco grande mudando na hora (preso no topo no celular);
  - bonecos já salvos continuam iguais, pixel por pixel (teste com a arte antiga congelada).
- [x] Bloco 5: escola virtual 2D (rota `/escola`), feita por degraus:
  - [x] Mapa do Bloco 1 do IF em dois andares, com escadas, móveis sólidos, cadeiras e tela cheia (PRs #25 e #28).
  - [x] Laboratório grande (27 lugares), cadeira marcada, quadro de avisos, presença e XP por tempo sentado conferidos no servidor, colegas em tempo real e aula ao vivo com os slides para todos.
  - [x] Biblioteca: sentar abre a lista de apostilas das aulas liberadas, por unidade.
  - [x] COPED: recado ao professor (só o aluno e o professor leem) e aba Recados no painel.
  - [x] Coord. Informática: sala da turma com os bonecos dos colegas.
  - [x] Pátio com 6 cantinhos de jogos (Xadrez espacial, Passatempos, Futebol espacial, Caça-bugs, Castelo do Código e Nave: Impostor).
  - [ ] Impostor com a escola de cenário (degrau 4, em andamento).
  - [ ] Chat geral: teste com dois aparelhos e aviso à coordenação antes de liberar aos alunos.
  - 💡 Impostor ao vivo com colegas: decidido deixar para depois.
  - [x] Colegas mais rápidos (11/12): o boneco desliza entre os pontos recebidos, com passos animados no próprio aparelho; posição só enquanto anda; Presença do Realtime mostra na hora quem já está na escola.
  - [x] Colegas "off" (11/12): o banco guarda o último lugar de cada um; quem está offline aparece apagado nesse lugar, e cada um volta de onde parou.
  - [x] Chat geral entre turmas (11/12): só apelidos, balão sobre a cabeça, filtro de palavrões e dados pessoais no banco, 1 mensagem a cada 3 s, denunciar (3 denúncias escondem a mensagem) e silenciar só para si; o professor vê o nome, apaga, silencia por 30 min ou 1 dia e liga/desliga o chat; guarda só as últimas 50 mensagens por 7 dias.
  - [x] Professor participante, etapa 1 (21/12): fora do Modo Ninja, o professor entra na Escola e nos Jogos pelo menu, com selo (estrela e nome dourados). O selo só vem do canal "professor" do Realtime, onde o banco deixa só o professor escrever; nos canais abertos, apelido que imita professor vira "Astronauta". Aviso "o professor está na escola agora" na escola e na ponte. Desafios ao vivo do professor (xadrez e futebol) chegam com o selo; ele joga sem XP, sem salvar e fora do ranking. A aula ao vivo só vale quando vem do canal do professor. No chat, o professor aparece com o nome de exibição e o selo.
  - [x] Professor participante, etapa 2 (22/12): botão "Na escola" do professor com a lista de quem está na escola agora (apelido, nome, turma e andar; nome e turma vêm do banco, só para o professor). Convites "Jogar xadrez", "Jogar futebol" e "Venha até aqui" pelo canal do professor, só para o aluno chamado; somem em 2 minutos; o aluno aceita ou diz "agora não" e o professor vê a resposta. No jogo, o professor vai ao saguão com o desafio já aberto só para aquele aluno. No "Venha até aqui", o boneco do aluno anda sozinho até o professor, passando pela escada se for outro andar. "Ocupado": os alunos veem "ocupado" ao lado do nome do professor.
  - [x] Professor participante, etapa 3 (22/12): na aba Recados do painel, o professor escreve para um aluno aprovado ou manda aviso para a turma toda (até 600 letras). O que ele manda fica registrado: o banco recusa editar ou apagar. O aluno vê no sininho do topo (recado do professor, aviso da turma e resposta ao recado da COPED), com bolinha de quantos são novos; abrir marca como lido. O professor vê quem já leu.
  - [x] Professor participante, etapa 4 (23/12): resumo por e-mail dos recados do professor que o aluno não leu no site há 1 hora. Sem o texto do recado, 1 por aluno por dia, das 8h às 20h, teto de 60 por dia (a conta do Gmail é a mesma do cadastro). O aluno desliga no sininho. Envio pela Action "Avisos por e-mail" (de hora em hora, script web/scripts/resumo-de-avisos.ts), porque as Edge Functions do Supabase não abrem as portas de SMTP. Falta o mantenedor guardar os segredos SUPABASE_SERVICE_ROLE_KEY, GMAIL_USUARIO e GMAIL_SENHA_APP no GitHub.

## Chefe da unidade (11/12, por etapas)

Desafio final de cada unidade: um exercício de código maior. Quem acerta todos os testes derrota o chefe e ganha 100 XP (a confirmar até a reconferência do professor). Não vale nota.

- [x] C1 banco e painel: chefe por unidade (nome e exercício do desafio), ligar e desligar por turma (só com a aula do desafio liberada), registro de quem venceu e XP que acompanha a reconferência; bloco "Chefe da unidade" no cartão da unidade, na aba Aulas.
- [x] C2 aluno: chefe no fim da unidade no mapa (cadeado, pronto para a luta, derrotado), faixa de luta no exercício do desafio com barra de vida que cai a cada teste certo, animação da derrota e medalha "Chefe Derrotado" (escudo), que sai junto se a reconferência retirar a vitória. Desenho provisório: o chefão roxo do Caça-bugs.
- [x] C3 arte: 8 chefes desenhados à mão (4 de Algoritmos e 4 de Dev Web), aprovados e ligados ao site pelo nome (PRs #82 e #86), e 4 peças raras do Hangar liberadas ao derrotar o chefe, com a regra validada no banco (PR #83). Os nomes dos chefes de Dev Web são provisórios.

## Fase 4: provas (no ar)

- [x] P1 banco: provas, questões com peso, tentativas, respostas, saídas da aba e segunda chamada, com regras de acesso e horário conferidos no banco.
- [x] P2 painel: aba Provas com a lista, montar e editar prova (turma, horário de abrir e fechar, duração, regra de saída da aba), questões das aulas ou criadas só para a prova, peso e ordem; questões travadas depois que algum aluno começa.
- [x] P3 aluno: lista de provas na ponte; tela da prova com cronômetro, tela cheia, colar desligado no editor, registro de saída da aba (detecta e avisa, não impede), salvar resposta por questão, entrega com confirmação e encerramento por tempo ou por saídas.
- [x] P4 acompanhar a prova (atualiza sozinho): quem está fazendo, entregou ou não começou, saídas da aba com o tempo fora, código de cada resposta, segunda chamada por aluno, reconferência no navegador do professor com os testes secretos e publicação das notas (só depois de reconferir e sem ninguém fazendo).
- [x] P5 planilha da prova (CSV): uma linha por aluno com situação, como terminou, saídas da aba, nota de cada questão e nota final.
- [ ] Prova de teste com turma pequena antes de valer nota.

## Loja, ranking e mapa (no ar)

- [x] Loja com moedas, separadas do XP (PR #36): uniforme aviador por patente, peças compradas com moedas, troca opcional de 50 XP por 1 moeda, professor muda preço e dá ou tira moedas. Sem dinheiro real e sem caixa surpresa.
- [x] Pets, peças exóticas e fundos na loja (PR #66).
- [x] Ranking da turma por apelido, só para quem quiser entrar (PR #27).
- [x] Mapa da disciplina em galáxia, um planeta por unidade (PR #19), com o chefe no fim de cada unidade.

## Jogos (no ar)

- [x] Tela `/jogos` em tela cheia, com cards, estatísticas, ranking e menu de fim de partida.
- [x] Xadrez, Forca, Caça-palavras, Memória, Caça-bugs (5 cenários, plataformas e escadas reais, chefão), Castelo do Código, Futebol espacial e Impostor na nave (mapa de 11 salas com câmera).
- [x] Corrida Orbital (28/12): corrida de carro vista por trás, 5 carros, 3 pistas (uma por nível), 3 voltas contra 5 pilotos do computador, turbo, moedas, pódio e ranking. Não salva a partida (dura cerca de 2 minutos).
- [x] Corrida Orbital, ampliação (30/12): som por código com botão de desligar; 6 modelos novos (hatch, sedã, carro baixo, caminhão, carreta e Bigfoot); compra com as moedinhas da lojinha (pódio rende 1, até 3 por dia); melhorias de velocidade, aceleração, curva e freio; 3 pistas novas e nível de piloto.
- [ ] Testar a Corrida Orbital num celular de verdade e ajustar a dificuldade.
- [x] Partidas ao vivo com canal próprio por partida (PRs #69 e #74); xadrez ao vivo com reenvio dos lances e aviso de conexão (PR #76).
- [ ] Futebol ao vivo mais liso (último PR da série, em andamento).
- [x] Esquadrão Órbita, jogo de naves visto por trás: fase 1 com 5 ondas, portais de Verdadeiro ou Falso e a Nave Loop.
- [ ] Esquadrão Órbita: fases 2 e 3, salvar e continuar, medalha e som.
- 💡 Tecla de trocar jogador e menu de times no futebol; zonas do Caça-bugs que mudam ao andar; arte nova no Xadrez, na Memória e no Caça-palavras.

### Salvar e jogar depois (PR #70, no ar)

- Xadrez (contra o computador), Forca, Caça-palavras e Memória salvam a partida exatamente onde parou.
- Castelo do Código salva no começo de cada sala; Caça-bugs, no começo de cada tela e na sala do chefão (fases extras de gelo e selva à parte).
- Futebol, Impostor e os jogos ao vivo não salvam (partidas curtas ou com outra pessoa).
- Aluno: tabela `partidas_salvas` com RLS (só a própria partida), mais cópia no navegador. Professor e Modo Ninja: só no navegador.
- A partida some ao terminar, em "Recomeçar" ou "Começar nova", e depois de 30 dias parada.
- Ideia: salvar também o Impostor.

## Pendências do mantenedor

- [ ] Teste real com conta de aluno e de professor no celular (cadastro, aprovação, aula, exercício, escola, loja).
- [ ] Teste do chat geral com dois aparelhos e aviso à coordenação antes de liberar.
- [ ] Envio dos slides de Algoritmos e Dev Web pelo painel; slides de Fundamentos.
- [ ] Confirmar se a edição no Canva pôs elemento da biblioteca do Canva no campo do futebol (ver CREDITS.md).
- [ ] Definir os nomes finais dos chefes de Dev Web e testar a luta e as peças raras com contas reais.

## Recomendações

1. Antes de abrir frentes novas, testar com uma turma real no celular e em dois aparelhos ao mesmo tempo.
2. Medir o uso do Supabase gratuito (mensagens do Realtime, tráfego de áudio e armazenamento) com uma turma real.
3. Antes de cada push com migration, conferir a maior data da `main` e dos PRs abertos; mergear um PR por vez e esperar a "Publicar".
4. Atualizar o PROJETO.md com as fases reais (escola, jogos, loja, chefe).

## Próximas fases (detalhes em PROJETO.md)

- [x] Gamificação e laboratório (Fases 2 e 3).
- [x] Provas (Fase 4).
- [ ] Java, C e C++ com servidor de execução, na Fase 5. Correção no servidor gratuito não cabe (Python gasta ~2,4 s de CPU para carregar, limite de 2 s); por isso a correção é no navegador, com reconferência pelo professor.
