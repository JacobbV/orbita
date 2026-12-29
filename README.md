<div align="center">

<a href="https://jacobbv.github.io/orbita/">
  <img src="docs/readme/capa.svg" alt="Órbita, plataforma de estudo gamificada do IFPB Catolé do Rocha" width="100%">
</a>

<br>

**Uma escola inteira dentro de uma nave espacial.**<br>
Aulas liberadas uma a uma, código rodando no navegador, XP, patentes, chefes de unidade,<br>
uma escola virtual em pixel art e uma sala de jogos, para as turmas do curso de Informática.

<br>

[![Testes](https://github.com/JacobbV/orbita/actions/workflows/testes.yml/badge.svg?event=pull_request)](https://github.com/JacobbV/orbita/actions/workflows/testes.yml)
[![Publicar](https://github.com/JacobbV/orbita/actions/workflows/publicar.yml/badge.svg)](https://github.com/JacobbV/orbita/actions/workflows/publicar.yml)
![React 19](https://img.shields.io/badge/React_19-161B33?logo=react&logoColor=22D3EE)
![TypeScript](https://img.shields.io/badge/TypeScript-161B33?logo=typescript&logoColor=22D3EE)
![Supabase](https://img.shields.io/badge/Supabase-161B33?logo=supabase&logoColor=22D3EE)
![Python no navegador](https://img.shields.io/badge/Python_no_navegador-161B33?logo=python&logoColor=FBBF24)

### [🚀 Entrar na nave](https://jacobbv.github.io/orbita/)

[Telas](#-telas) · [Jornada](#-a-jornada-do-aluno) · [Recursos](#-o-que-tem-a-bordo) · [Gamificação](#-gamificação) · [Professor](#-a-cabine-do-professor) · [Arquitetura](#-arquitetura) · [Segurança](#-segurança-e-privacidade) · [Como rodar](#-como-rodar) · [Testes](#-testes)

</div>

---

## 🪐 O que é

O **Órbita** reúne, em um só lugar, o que as disciplinas de programação precisam: slides, apostilas, áudio, exercícios com correção na hora, provas e acompanhamento da turma. Tudo embrulhado em um universo espacial em que estudar rende XP, patente, medalha e roupa nova para o seu tripulante.

| Disciplina | Turmas | Conteúdo |
| --- | --- | --- |
| Algoritmos e Lógica de Programação | 1º ano de Informática | 4 unidades · Python, decisões, laços, listas e funções |
| Desenvolvimento de Aplicações Web | 3º ano de Informática | 4 unidades · HTML, CSS, JavaScript, back-end e publicação |
| Fundamentos do Computador | 1º ano de Informática | 4 unidades · hardware, sistemas numéricos e redes |

## 📸 Telas

> Todas as imagens usam contas e nomes inventados, em um banco local de teste.

<table>
  <tr>
    <td width="50%"><img src="docs/readme/inicio.webp" alt="Página inicial"><p align="center"><b>Página inicial</b></p></td>
    <td width="50%"><img src="docs/readme/ponte.webp" alt="Ponte de comando do aluno"><p align="center"><b>Ponte de comando</b>: XP, patente e próxima missão</p></td>
  </tr>
  <tr>
    <td><img src="docs/readme/mapa.webp" alt="Mapa da galáxia"><p align="center"><b>Mapa da galáxia</b>: cada unidade é um planeta</p></td>
    <td><img src="docs/readme/laboratorio.webp" alt="Laboratório de código"><p align="center"><b>Laboratório</b>: Python no navegador, com testes</p></td>
  </tr>
  <tr>
    <td><img src="docs/readme/hangar.webp" alt="Hangar"><p align="center"><b>Hangar</b>: monte o seu tripulante</p></td>
    <td><img src="docs/readme/medalhas.webp" alt="Medalhas"><p align="center"><b>Medalhas</b>: as ganhas e como ganhar as outras</p></td>
  </tr>
  <tr>
    <td><img src="docs/readme/escola.webp" alt="Escola virtual"><p align="center"><b>Escola virtual</b>: o bloco de aulas em 2D</p></td>
    <td><img src="docs/readme/jogos.webp" alt="Sala de jogos"><p align="center"><b>Sala de jogos</b></p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/readme/professor.webp" alt="Painel do professor"><p align="center"><b>Painel do professor</b>: pedidos, aulas, exercícios, turmas, entregas, provas, recados e loja</p></td>
  </tr>
</table>

### 📱 No celular

<table>
  <tr>
    <td width="33%"><img src="docs/readme/cel-ponte.webp" alt="Ponte no celular"></td>
    <td width="33%"><img src="docs/readme/cel-mapa.webp" alt="Mapa no celular"></td>
    <td width="33%"><img src="docs/readme/cel-jogos.webp" alt="Jogos no celular"></td>
  </tr>
</table>

O site é pensado primeiro para o celular e testado de **320 px até 2560 px**, sem rolagem horizontal e com alvos de toque de pelo menos 44 px.

## 🧭 A jornada do aluno

```mermaid
flowchart LR
    A["📝 Cadastro<br/>e-mail acadêmico"] --> B["⏳ Aguardando<br/>aprovação"]
    B -->|professor aprova| C["🛰️ Ponte de<br/>comando"]
    C --> D["📚 Aula liberada<br/>slides · apostila · áudio"]
    D --> E["🧪 Laboratório<br/>rodar e entregar"]
    E --> F["⭐ XP, patente<br/>e medalhas"]
    F --> G["👾 Chefe da<br/>unidade"]
    G --> C
```

## 🧰 O que tem a bordo

### 📚 Estudo

- **Aulas liberadas uma a uma**, por turma. O que não foi liberado aparece com cadeado e sem conteúdo.
- **Slides, apostila e áudio** em armazenamento privado, com marca-d'água do aluno e barreiras contra download.
- **Lápis, marca-texto e marcador de página** nos slides, salvos para cada pessoa.
- **Anotações privadas** na tela da aula.

### 🧪 Laboratório

- **Python, JavaScript e HTML/CSS rodando no próprio navegador**, sem instalar nada.
- Editor com cores, terminal com `input()` e prévia ao vivo para páginas.
- **Testes visíveis, ocultos e secretos**, com conferência flexível da saída.
- **Dicas aos poucos**, diferença entre a saída obtida e a esperada, e **erros explicados em português**.
- Entrega única, com reconferência do professor.

### 📝 Provas

- Horário de abrir e fechar, duração, peso por questão e segunda chamada.
- Acompanhamento ao vivo de quem está fazendo.
- **Saída da aba detectada e avisada** (o site registra, mas não consegue impedir).
- Notas publicadas só depois da reconferência, com planilha CSV.

### 🏫 Escola virtual

- O bloco de aulas em dois andares, com salas, escadas, biblioteca, laboratório e pátio.
- **Colegas ao vivo**, chat geral só por apelidos, com filtro, denúncia e moderação.
- **Aula ao vivo**: o professor abre, os alunos sentam e os slides aparecem para todos.
- XP de presença por tempo sentado, conferido no servidor.

### 🕹️ Sala de jogos

| Jogo | Do que se trata |
| --- | --- |
| 🐛 Caça-bugs | Plataforma com monstros de código, cinco cenários e chefão |
| 🏰 Castelo do Código | Salas, monstros, portas e o Guardião do Loop |
| 🚀 Esquadrão Órbita | Nave vista por trás, com portais de verdadeiro ou falso |
| 🏎️ Corrida Orbital | Três pistas, turbo, moedas e pódio |
| 🕵️ Impostor na nave | Tarefas no escuro até descobrir quem sabota |
| ⚽ Futebol espacial | Contra o computador ou ao vivo com um colega |
| ♟️ Xadrez espacial | Contra o computador ou ao vivo |
| 🔤 Forca, Caça-palavras e Memória | Vocabulário de programação |

Jogo não vale nota nem XP. Várias partidas podem ser salvas para continuar depois.

## ⭐ Gamificação

<div align="center">

| 1 | 2 | 3 | 4 | 5 | 6 |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **Cadete** | **Piloto** | **Navegador** | **Engenheiro de Bordo** | **Comandante** | **Almirante Galáctico** |
| 0 XP | 100 XP | 250 XP | 500 XP | 900 XP | 1500 XP |

<br>

<img src="docs/readme/medalhas.svg" alt="Medalhas em pixel art" width="100%">

**30 medalhas** de estudo, código e conquistas especiais, com séries próprias para Python, JavaScript e HTML/CSS.

</div>

- **Hangar:** corpo, pele, rosto, cabelo, roupa e acessórios. Peças novas abrem com a patente.
- **Loja:** moedas separadas do XP, para uniformes, pets, peças exóticas e fundos. Sem dinheiro real e sem caixa surpresa.
- **Apelidos por sorteio**, sem campo de texto livre.
- **Ranking opcional** por apelido: entra só quem quiser.

### 👾 Chefes de unidade

No fim de cada unidade há um desafio de código maior. Cada teste certo tira vida do chefe; acertar todos rende XP, a medalha **Chefe Derrotado** e peças raras no Hangar.

<div align="center">
<img src="docs/readme/chefes.svg" alt="Os oito chefes de unidade" width="100%">
</div>

## 🧑‍🚀 A cabine do professor

- Aprovar ou recusar pedidos de acesso, um a um ou todos.
- Liberar aulas por turma e enviar slides, apostilas e áudios em lote.
- Criar exercícios e provas, rever entregas, comentar, ajustar nota e devolver.
- Ver a turma (**Tripulação**), dar XP com motivo e baixar relatórios em CSV.
- **Ver como aluno** e **Modo Ninja**, para navegar pela plataforma com tudo aberto.
- Recados para um aluno ou para a turma, com resumo diário por e-mail.
- Entrar na escola e nos jogos com um selo que só o professor tem.

## 🛠️ Arquitetura

```mermaid
flowchart TB
    subgraph Navegador["🖥️ Navegador"]
        SPA["React + TypeScript (Vite)"]
        PY["Pyodide<br/>Python em um worker"]
        SB["iframe isolado<br/>JS e HTML/CSS"]
        ED["CodeMirror 6"]
        SPA --- ED
        SPA --> PY
        SPA --> SB
    end
    subgraph Supabase["☁️ Supabase"]
        AUTH["Auth<br/>e-mail acadêmico"]
        DB[("Postgres<br/>RLS em todas as tabelas")]
        ST["Storage privado<br/>materiais das aulas"]
        RT["Realtime<br/>escola e jogos ao vivo"]
    end
    SPA --> AUTH
    SPA --> DB
    SPA --> ST
    SPA <--> RT
    GH["⚙️ GitHub Actions"] -->|site| PAGES["GitHub Pages"]
    GH -->|migrations| DB
```

A correção dos exercícios acontece **no navegador**: não há servidor executando código de aluno. As entregas valem como XP "a confirmar" até o professor reconferir com os testes secretos.

## 🔒 Segurança e privacidade

Os alunos são menores de idade, e os dados seguem a LGPD.

- Cadastro só com `@academico.ifpb.edu.br`, **validado no banco**, além do formulário.
- O aluno só vê conteúdo de turma depois da aprovação do professor.
- **Row Level Security em todas as tabelas**, com testes das regras de acesso.
- Dados mínimos: nome, e-mail acadêmico e turma. Nada de foto.
- No site vai apenas a chave pública do Supabase. A chave de serviço fica nos segredos.
- Exemplos e testes usam somente nomes inventados.

## 💻 Como rodar

Requisitos: **Node.js 22+** e **Docker** (para o Supabase local).

```bash
git clone https://github.com/JacobbV/orbita.git
cd orbita

# 1. Banco local (aplica todas as migrations)
npx supabase start

# 2. Site
cd web
npm install
cp .env.example .env.local   # preencha com API_URL e ANON_KEY de `npx supabase status`
npm run dev                  # http://localhost:5173/orbita/
```

Os e-mails de confirmação do ambiente local aparecem no Mailpit: http://127.0.0.1:54324

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Sobe o site para desenvolvimento |
| `npm run build` | Gera a versão de publicação em `web/dist` |
| `npm run lint` | Revisa o código e os tipos |
| `npm test` | Testes de unidade e de interface |
| `npm run e2e` | Testes de ponta a ponta |
| `npx supabase test db` | Testes das regras do banco (na raiz) |
| `npx supabase db reset` | Zera o banco local e aplica tudo de novo (na raiz) |

## ✅ Testes

| Camada | Ferramenta | Quantidade em 29/12/2026 |
| --- | --- | --- |
| Regras do banco | pgTAP | 750 testes |
| Unidade e interface | Vitest + Testing Library | 812 testes |
| Ponta a ponta | Playwright | 287 testes |

```bash
cd web
npx playwright install chromium   # só na primeira vez
npm run e2e
```

A cada pull request para a `main`, o GitHub roda lint, testes, build, testes do banco e testes de navegador contra um Supabase criado na própria máquina, **sem usar segredos**.

## 🚢 Publicação

Cada merge na `main` aplica as migrations novas no Supabase da nuvem e publica o site no GitHub Pages.

<details>
<summary><b>Configuração necessária no GitHub e no Supabase</b></summary>

<br>

- Segredos do repositório (Settings → Secrets and variables → Actions): `SUPABASE_ACCESS_TOKEN` e `SUPABASE_DB_PASSWORD`. Para os avisos por e-mail: `SUPABASE_SERVICE_ROLE_KEY`, `GMAIL_USUARIO` e `GMAIL_SENHA_APP`.
- GitHub Pages com a fonte "GitHub Actions" (Settings → Pages).
- `web/.env.production` guarda a URL e a chave **pública** do projeto. A chave secreta nunca entra em arquivo.
- Os modelos de e-mail ficam em `supabase/templates/` e, na nuvem, são colados em Authentication → Emails.
- O papel de professor é dado somente por SQL: `supabase/scripts/tornar-professor.sql`.

</details>

## 🗂️ Estrutura

```text
orbita/
├── web/                    # o site
│   ├── src/pages/          # telas do aluno e do professor
│   ├── src/lab/            # laboratório de código
│   ├── src/arte/           # pixel art feita em código
│   ├── src/lib/            # regras, acesso a dados e jogos
│   └── e2e/                # testes de ponta a ponta
├── supabase/
│   ├── migrations/         # uma migration por mudança
│   ├── tests/database/     # testes pgTAP
│   └── templates/          # e-mails em português
├── docs/                   # projeto, roteiro, guia de estilo e protótipo
└── .github/workflows/      # testes, publicação e avisos
```

## 🗺️ Documentação e próximos passos

- [**Projeto**](docs/PROJETO.md): visão, fluxos, banco de dados, fases e riscos.
- [**Roteiro**](docs/ROTEIRO.md): o que está feito, o que falta e as ideias.
- [**Guia de estilo**](docs/STYLE_GUIDE.md): a direção de arte.
- [**Créditos**](CREDITS.md): fontes, bibliotecas e imagens, com as licenças.

No horizonte: **Java, C e C++** com servidor de execução (Fase 5).

## 📜 Licença

A arte original do Órbita (tripulantes, medalhas, chefes, cenários e ícones) tem **todos os direitos reservados**: veja [LICENCA-ARTE.md](LICENCA-ARTE.md). Fontes e bibliotecas seguem as próprias licenças, e algumas imagens de jogos foram geradas por ferramentas de IA, como detalhado em [CREDITS.md](CREDITS.md).

---

<div align="center">

Feito para as turmas do **IFPB, Campus Catolé do Rocha**.

**Desenvolvido por [QYUDEV.](https://jacobbv.github.io)**

</div>
