# Roteiro do Órbita

Lista viva do que já foi feito, do que falta e das ideias novas. Atualizada a cada etapa. A visão completa e as fases estão em [PROJETO.md](PROJETO.md).

Legenda: `[x]` feito · `[ ]` falta · 💡 ideia (ainda não decidida)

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

## Melhorias da aula e dos exercícios (bloco 2 de 5, em revisão)

Plano completo em /mnt/project-files/ideias-novembro/PLANO-aula-escola-e-correcoes.md. Ordem: 1 correções do exercício, 2 tela de aula, 3 provas (Fase 4), 4 Hangar novo, 5 escola virtual.

### Bloco 1: correções do exercício

- [x] Tela de exercício estilo IDE: o botão Testar sai e o Rodar mostra a saída num terminal; o `input()` pede a resposta no próprio terminal (Python e JavaScript). Terminando o programa, os testes rodam sozinhos.
- [x] Entregar sempre visível, com a pergunta "Deseja realmente entregar?" (depois de entregue não dá para desfazer nem mudar).
- [x] Entrega única por exercício, regra no banco. O professor pode devolver para o aluno refazer.
- [x] Aba "Entregas" no painel: turma, aula, exercício e aluno; abre o código, roda todos os testes (inclusive secretos), ajusta a nota, comenta e devolve.
- [x] Ponte do aluno mostra se o exercício foi entregue, corrigido (com a nota) ou devolvido; a tela do exercício mostra nota e comentário do professor.
- [x] Tripulação: grade com o boneco de cada aluno da turma; clicar abre o perfil (patente, XP, medalhas, últimas entregas).
- [x] Bloco 1 mergeado (PR #12).
- [ ] Falta: conferir no site publicado.

### Bloco 2: tela da aula

- [x] Página da aula (`/aula/:id`): slides em cima, cartões "Nesta aula" e "Exercícios" na lateral (embaixo dos slides no celular), apostila em HTML e áudio da aula. A ponte tem um só botão "Abrir a aula".
- [x] Professor escreve até 5 tópicos por aula e envia apostila (.html) e áudio (.mp3), um a um ou em lote pelo nome (`ALG_U4_A2_apostila.html`, `ALG_U4_A2_audio.mp3`).
- [x] Mesmas barreiras dos slides na apostila (sem salvar, marca-d'água com o nome do aluno). O áudio só baixa quando o aluno pede e não oferece download.
- [x] 10 XP por ouvir o áudio até o fim, uma vez por aula.
- [ ] Falta: conferir o peso do áudio no tráfego do Supabase gratuito quando houver áudios reais (um de 12 min com qualidade de voz fica perto de 3 MB).

### Ajustes dos exercícios e dos slides (branch `claude/project-thread-5lsmn8`, em revisão)

- [x] Conferência flexível da saída, padrão em todos os exercícios: contam os números e as palavras que vieram da entrada do teste (mais as palavras que o professor marcar), na ordem. Texto em volta, aspas, colchetes, vírgulas, dois-pontos, maiúsculas, acentos e espaços não contam. O professor escolhe por exercício: só os valores, texto flexível ou texto exato. Vale para testes visíveis, ocultos e secretos, reconferência e provas. Exercícios antigos passam para "só os valores"; entregas e notas já guardadas não mudam.
- [x] Caixa do enunciado separada do título, com a explicação de como o site confere. No erro, mostra o que foi comparado.
- [x] Aba Aulas do painel: setas para recolher as unidades; só a atual (última com aula liberada) começa aberta; botão para abrir ou fechar todas.
- [x] Slides: botão "Editar" que vem dentro do arquivo some para o aluno (continua para o professor); sem reenviar os slides.
- [x] Slides: marcador de página ("Parei aqui") para professor e aluno, guardado no banco; ao abrir, oferece continuar do slide marcado.
- [x] Slides: lápis, marca-texto, borracha, desfazer e limpar tela, com salvamento automático por pessoa.
- [ ] Ideias para os exercícios, ainda sem construir: ver a lista no corpo do PR.

### Próximos blocos

- [x] Bloco 3: Fase 4 (provas), já aprovada (PR #13, em revisão).
- [x] Bloco 4: Hangar novo (branch `hangar-novo`, em revisão):
  - arte aprovada em 27/11: base feminina e masculina, 3 alturas e 4 tipos de corpo (24 combinações); no feminino, cintura fina, leve marcação do peito, queixo afilado e cílios;
  - farda do IF sem logotipo (camisa branca com mangas e gola verdes, calça jeans azul ou preta, tênis preto ou branco);
  - peças novas: rostos, barbas, cabelos (moicano punk, black power, tranças...), cores com degradê e "escolher minha cor", tons de pele, partes de cima, de baixo, calçados e acessórios de cabeça, rosto e corpo;
  - tela nova com abas e grupos, bolinhas de cor, quadradinhos só com a peça e o boneco grande mudando na hora (preso no topo no celular);
  - bonecos já salvos continuam iguais, pixel por pixel (teste com a arte antiga congelada).
- [ ] Bloco 5: escola virtual 2D por degraus (mapa, colegas, frases prontas); chat livre só depois de conversar com a coordenação.
  - [x] Colegas mais rápidos (11/12): o boneco desliza entre os pontos recebidos, com passos animados no próprio aparelho; posição só enquanto anda; Presença do Realtime mostra na hora quem já está na escola.
  - [x] Colegas "off" (11/12): o banco guarda o último lugar de cada um; quem está offline aparece apagado nesse lugar, e cada um volta de onde parou.
  - [x] Chat geral entre turmas (11/12): só apelidos, balão sobre a cabeça, filtro de palavrões e dados pessoais no banco, 1 mensagem a cada 3 s, denunciar (3 denúncias escondem a mensagem) e silenciar só para si; o professor vê o nome, apaga, silencia por 30 min ou 1 dia e liga/desliga o chat; guarda só as últimas 50 mensagens por 7 dias.

## Chefe da unidade (11/12, por etapas)

Desafio final de cada unidade: um exercício de código maior. Quem acerta todos os testes derrota o chefe e ganha 100 XP (a confirmar até a reconferência do professor). Não vale nota.

- [x] C1 banco e painel: chefe por unidade (nome e exercício do desafio), ligar e desligar por turma (só com a aula do desafio liberada), registro de quem venceu e XP que acompanha a reconferência; bloco "Chefe da unidade" no cartão da unidade, na aba Aulas.
- [x] C2 aluno: chefe no fim da unidade no mapa (cadeado, pronto para a luta, derrotado), faixa de luta no exercício do desafio com barra de vida que cai a cada teste certo, animação da derrota e medalha "Chefe Derrotado" (escudo), que sai junto se a reconferência retirar a vitória. Desenho provisório: o chefão roxo do Caça-bugs.
- [ ] C3 arte: os 4 chefes de Algoritmos e as 4 peças raras desenhados à mão, com prévia para aprovação antes de ligar ao Hangar.

## Fase 4: provas (branch `fase-4-provas`, em revisão)

- [x] P1 banco: provas, questões com peso, tentativas, respostas, saídas da aba e segunda chamada, com regras de acesso e horário conferidos no banco.
- [x] P2 painel: aba Provas com a lista, montar e editar prova (turma, horário de abrir e fechar, duração, regra de saída da aba), questões das aulas ou criadas só para a prova, peso e ordem; questões travadas depois que algum aluno começa.
- [x] P3 aluno: lista de provas na ponte; tela da prova com cronômetro, tela cheia, colar desligado no editor, registro de saída da aba (detecta e avisa, não impede), salvar resposta por questão, entrega com confirmação e encerramento por tempo ou por saídas.
- [x] P4 acompanhar a prova (atualiza sozinho): quem está fazendo, entregou ou não começou, saídas da aba com o tempo fora, código de cada resposta, segunda chamada por aluno, reconferência no navegador do professor com os testes secretos e publicação das notas (só depois de reconferir e sem ninguém fazendo).
- [x] P5 planilha da prova (CSV): uma linha por aluno com situação, como terminou, saídas da aba, nota de cada questão e nota final.

## Jogos: salvar e jogar depois (em revisão)

- Xadrez (contra o computador), Forca, Caça-palavras e Memória salvam a partida exatamente onde parou.
- Castelo do Código salva no começo de cada sala; Caça-bugs, no começo de cada tela e na sala do chefão (fases extras de gelo e selva à parte).
- Futebol, Impostor e os jogos ao vivo não salvam (partidas curtas ou com outra pessoa).
- Aluno: tabela `partidas_salvas` com RLS (só a própria partida), mais cópia no navegador. Professor e Modo Ninja: só no navegador.
- A partida some ao terminar, em "Recomeçar" ou "Começar nova", e depois de 30 dias parada.
- Falta: nada previsto. Ideia: salvar também o Impostor quando a arte nova e o mapa maior entrarem.

## Ideias

- 💡 **Avatar do professor** (pedido em 22/11): o professor também tem boneco em pixel art, montado por ele no Hangar, com visual de nerd (óculos, barba e roupas próprias), sem jaleco. Entra junto com o avatar dos alunos, na gamificação.

## Próximas fases (detalhes em PROJETO.md)

- [ ] Gamificação: XP, patentes, medalhas e avatar em pixel art no Hangar (plano junto com o laboratório em revisão, 22/11).
- [ ] Laboratório de código no navegador (Python com Pyodide; JavaScript, HTML e CSS em moldura isolada), junto com a gamificação; modo prova na Fase 4. Correção no servidor gratuito não cabe (Python gasta ~2,4 s de CPU para carregar, limite de 2 s): plano é corrigir no navegador com reconferência pelo professor.
- [ ] Java, C e C++ com servidor de execução, na Fase 5.
