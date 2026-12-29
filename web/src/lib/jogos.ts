import type { Escolhas } from '../arte/avatar'
import { avatarPadrao, limparEscolhas } from './avatar'
import { supabase } from './supabase'

// Jogos rápidos da escola virtual: memória, forca e caça-palavras.
// As regras e as pontuações são puras (testáveis); o banco guarda só a melhor
// pontuação de cada aluno. Jogo não dá XP nem nota.

export type JogoId = 'memoria' | 'forca' | 'caca-palavras' | 'caca-bugs' | 'xadrez' | 'futebol' | 'impostor' | 'castelo' | 'corrida' | 'nave'
export type NivelDoJogo = 'facil' | 'medio' | 'dificil'

/** Fases extras do Caça-bugs, depois do difícil. Valem como difícil no ranking. */
export type FaseExtra = 'gelo' | 'selva'
export const NOME_DA_FASE: Record<FaseExtra, string> = { gelo: 'Gelo', selva: 'Selva' }

export const NIVEIS: NivelDoJogo[] = ['facil', 'medio', 'dificil']
export const NOME_DO_NIVEL: Record<NivelDoJogo, string> = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' }

/** Categorias da sala de jogos. Para um jogo novo, escolha uma (ou crie outra aqui). */
export type CategoriaDoJogo = 'acao' | 'esporte' | 'estrategia' | 'misterio' | 'palavras'
export const CATEGORIAS: Array<{ id: CategoriaDoJogo; nome: string }> = [
  { id: 'acao', nome: 'Ação' },
  { id: 'esporte', nome: 'Esporte' },
  { id: 'estrategia', nome: 'Estratégia' },
  { id: 'misterio', nome: 'Mistério' },
  { id: 'palavras', nome: 'Palavras e memória' },
]
export const CATEGORIA_DO_JOGO: Record<JogoId, CategoriaDoJogo> = {
  'caca-bugs': 'acao',
  castelo: 'acao',
  nave: 'acao',
  impostor: 'misterio',
  futebol: 'esporte',
  corrida: 'esporte',
  xadrez: 'estrategia',
  memoria: 'palavras',
  forca: 'palavras',
  'caca-palavras': 'palavras',
}

export interface InfoDoJogo {
  id: JogoId
  nome: string
  descricao: string
  /** O que cada nível muda. */
  niveis: Record<NivelDoJogo, string>
}

export const JOGOS: InfoDoJogo[] = [
  {
    id: 'caca-bugs',
    nome: 'Caça-bugs',
    descricao: 'Atire nos monstros que carregam código com erro e derrote o chefão do planeta.',
    niveis: { facil: '8 monstros, chefão fraco', medio: '12 monstros, mais rápido', dificil: '16 monstros, bem rápido' },
  },
  {
    id: 'castelo',
    nome: 'Castelo do Código',
    descricao: 'Explore as salas de um castelo em ruínas, golpeie monstros, abra as portas e derrote o Guardião do Loop.',
    niveis: { facil: '4 vidas, Guardião fraco', medio: '3 vidas, monstros mais rápidos', dificil: '3 vidas, Guardião forte e monstros bem rápidos' },
  },
  {
    id: 'nave',
    nome: 'Esquadrão Órbita',
    descricao: 'Pilote um caça, derrube ondas de drones, escolha o portal certo e vença a Nave Loop.',
    niveis: { facil: 'Menos drones, mais escudo', medio: '5 ondas e o chefe', dificil: 'Muitos drones, bem rápidos' },
  },
  {
    id: 'impostor',
    nome: 'Impostor na nave',
    descricao: 'Nave infectada, no escuro. Faça tarefas de código e descubra qual dos 4 colegas é o impostor antes que sobre só você.',
    niveis: { facil: 'Impostor lento', medio: 'Impostor esperto', dificil: 'Impostor rápido e traiçoeiro' },
  },
  {
    id: 'futebol',
    nome: 'Futebol espacial',
    descricao: 'Futebol 3 contra 3 num campo flutuando no universo. Faça mais gols que o computador em 90 segundos.',
    niveis: { facil: 'Time lento', medio: 'Time esperto', dificil: 'Time rápido e preciso' },
  },
  {
    id: 'corrida',
    nome: 'Corrida Orbital',
    descricao: 'Corrida de carro em pistas espaciais. São 3 voltas contra 5 pilotos: junte moedas, use o turbo e chegue na frente.',
    niveis: { facil: 'Anel de Saturno: curvas abertas', medio: 'Vale dos Cristais: curvas em S', dificil: 'Cinturão de Asteroides: curvas fechadas e pedras' },
  },
  {
    id: 'xadrez',
    nome: 'Xadrez espacial',
    descricao: 'Jogue xadrez contra o computador, com peças de ovos de alienígena, estações e foguetes.',
    niveis: { facil: 'Computador iniciante', medio: 'Computador atento', dificil: 'Computador esperto' },
  },
  {
    id: 'memoria',
    nome: 'Memória galáctica',
    descricao: 'Vire as cartas e ache os pares de planetas e monstros.',
    niveis: { facil: '4×4 (8 pares)', medio: '6×6 (18 pares)', dificil: '8×8 (32 pares)' },
  },
  {
    id: 'forca',
    nome: 'Forca do código',
    descricao: 'Descubra 5 palavras de programação antes de errar 6 letras em cada uma.',
    niveis: { facil: 'Palavras curtas', medio: 'Palavras médias', dificil: 'Palavras longas' },
  },
  {
    id: 'caca-palavras',
    nome: 'Caça-palavras',
    descricao: 'Ache as palavras escondidas na grade, o mais rápido que puder.',
    niveis: { facil: '8×8, 5 palavras', medio: '10×10, 7 palavras', dificil: '12×12, 9 palavras' },
  },
]

export function nomeDoJogo(id: JogoId): string {
  return JOGOS.find((j) => j.id === id)?.nome ?? id
}

// -----------------------------------------------------------------------------
// Sorteio com semente (partidas repetíveis nos testes)
// -----------------------------------------------------------------------------
export type Sorteio = () => number

export function sorteioComSemente(semente: number): Sorteio {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function embaralhar<T>(itens: readonly T[], sorteio: Sorteio): T[] {
  const r = [...itens]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1))
    ;[r[i], r[j]] = [r[j] as T, r[i] as T]
  }
  return r
}

/** Tira acentos e passa para maiúsculas: “Variável” vira “VARIAVEL”. */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
}

// -----------------------------------------------------------------------------
// Memória
// -----------------------------------------------------------------------------
export const PARES_DA_MEMORIA: Record<NivelDoJogo, number> = { facil: 8, medio: 18, dificil: 32 }
export const COLUNAS_DA_MEMORIA: Record<NivelDoJogo, number> = { facil: 4, medio: 6, dificil: 8 }

/** Baralho embaralhado: cada número de figura aparece duas vezes. */
export function criarBaralho(nivel: NivelDoJogo, sorteio: Sorteio, totalDeFiguras = 36): number[] {
  const pares = PARES_DA_MEMORIA[nivel]
  const figuras = embaralhar(Array.from({ length: totalDeFiguras }, (_, i) => i), sorteio).slice(0, pares)
  return embaralhar([...figuras, ...figuras], sorteio)
}

export function pontosDaMemoria(nivel: NivelDoJogo, erros: number, segundos: number): number {
  return Math.max(0, PARES_DA_MEMORIA[nivel] * 60 - erros * 6 - Math.floor(segundos))
}

// -----------------------------------------------------------------------------
// Dicas das palavras (Forca e Caça-palavras)
// -----------------------------------------------------------------------------
export type Assunto = 'Algoritmos' | 'Informática' | 'Python' | 'Web'

export interface DicaDaPalavra {
  assunto: Assunto
  dica: string
}

const d = (assunto: Assunto, dica: string): DicaDaPalavra => ({ assunto, dica })

export const DICAS: Record<string, DicaDaPalavra> = {
  LOOP: d('Algoritmos', 'repete um trecho do programa várias vezes'),
  CÓDIGO: d('Algoritmos', 'o texto que o programador escreve para o computador'),
  DADO: d('Algoritmos', 'uma informação que o programa guarda e usa'),
  BUG: d('Algoritmos', 'um erro escondido no programa'),
  LISTA: d('Python', 'guarda vários valores em sequência, entre colchetes'),
  TEXTO: d('Python', 'letras e palavras entre aspas'),
  SOMA: d('Algoritmos', 'resultado da operação de juntar valores com +'),
  ERRO: d('Algoritmos', 'o que aparece quando o programa não consegue rodar'),
  VARIÁVEL: d('Algoritmos', 'uma caixinha com nome que guarda um valor'),
  FUNÇÃO: d('Algoritmos', 'bloco com nome que pode ser chamado várias vezes'),
  PYTHON: d('Python', 'a linguagem de programação que usamos no laboratório'),
  STRING: d('Python', 'o tipo de dado que guarda texto'),
  INTEIRO: d('Python', 'o tipo de número sem vírgula (int)'),
  CONDIÇÃO: d('Algoritmos', 'pergunta de sim ou não usada no if'),
  ARQUIVO: d('Informática', 'documento guardado no computador'),
  TERMINAL: d('Informática', 'tela preta onde se digitam comandos'),
  COMENTÁRIO: d('Python', 'nota no código que o computador ignora, começa com #'),
  OPERADOR: d('Algoritmos', 'símbolo que faz uma conta ou comparação, como + e =='),
  BOOLEANO: d('Python', 'tipo que só vale Verdadeiro ou Falso'),
  IMPRIMIR: d('Python', 'mostrar algo na tela com o print'),
  ALGORITMO: d('Algoritmos', 'passo a passo para resolver um problema'),
  COMPILADOR: d('Informática', 'traduz o código para a linguagem da máquina'),
  BIBLIOTECA: d('Python', 'conjunto de funções prontas que você importa'),
  RECURSÃO: d('Algoritmos', 'função que chama a si mesma'),
  PARÂMETRO: d('Algoritmos', 'valor que a função recebe para trabalhar'),
  NAVEGADOR: d('Web', 'programa que abre sites, como o Firefox'),
  INTERFACE: d('Web', 'a parte da tela com que a pessoa conversa com o programa'),
  REPOSITÓRIO: d('Informática', 'pasta de um projeto guardada no GitHub'),
  JAVASCRIPT: d('Web', 'a linguagem que dá vida às páginas da internet'),
  FLUXOGRAMA: d('Algoritmos', 'desenho do algoritmo com caixas e setas'),
  DEPURAÇÃO: d('Algoritmos', 'caçar e consertar os bugs do programa'),
  TELA: d('Informática', 'onde o computador mostra as imagens'),
  TECLA: d('Informática', 'peça do teclado que você aperta'),
  NOME: d('Algoritmos', 'como chamamos uma variável ou função'),
  MOUSE: d('Informática', 'aponta e clica na tela'),
  REDE: d('Informática', 'computadores ligados para trocar informações'),
  SITE: d('Web', 'conjunto de páginas da internet'),
  LINK: d('Web', 'texto que leva para outra página ao clicar'),
  ÍCONE: d('Web', 'desenho pequeno que representa um programa ou ação'),
}

export function dicaDaPalavra(palavra: string): DicaDaPalavra {
  return DICAS[palavra] ?? { assunto: 'Informática', dica: 'palavra da nossa matéria' }
}

// -----------------------------------------------------------------------------
// Forca
// -----------------------------------------------------------------------------
export const ERROS_DA_FORCA = 6
export const PALAVRAS_POR_PARTIDA = 5

export const PALAVRAS_DA_FORCA: Record<NivelDoJogo, string[]> = {
  facil: ['LOOP', 'CÓDIGO', 'DADO', 'TELA', 'BUG', 'TECLA', 'NOME', 'LISTA', 'TEXTO', 'SOMA', 'MOUSE', 'ERRO', 'REDE', 'SITE', 'LINK', 'ÍCONE'],
  medio: ['VARIÁVEL', 'FUNÇÃO', 'PYTHON', 'STRING', 'INTEIRO', 'CONDIÇÃO', 'ARQUIVO', 'TERMINAL', 'COMENTÁRIO', 'OPERADOR', 'BOOLEANO', 'IMPRIMIR'],
  dificil: ['ALGORITMO', 'COMPILADOR', 'BIBLIOTECA', 'RECURSÃO', 'PARÂMETRO', 'NAVEGADOR', 'INTERFACE', 'REPOSITÓRIO', 'JAVASCRIPT', 'FLUXOGRAMA', 'DEPURAÇÃO'],
}

export interface EstadoDaForca {
  /** Palavra com os acentos, como aparece na tela. */
  palavra: string
  /** Letras (sem acento) já tentadas. */
  tentativas: string[]
  erros: number
  /** Cada letra da palavra: a letra, ou null enquanto escondida. */
  mascara: (string | null)[]
  ganhou: boolean
  perdeu: boolean
}

export function estadoDaForca(palavra: string, tentativas: readonly string[]): EstadoDaForca {
  const alvo = normalizar(palavra)
  const unicas = [...new Set(tentativas.map((t) => normalizar(t)))]
  const erros = unicas.filter((t) => !alvo.includes(t)).length
  const mascara = [...palavra].map((ch, i) => (unicas.includes(alvo[i] as string) ? ch : null))
  const ganhou = mascara.every((m) => m !== null)
  return { palavra, tentativas: unicas, erros, mascara, ganhou, perdeu: !ganhou && erros >= ERROS_DA_FORCA }
}

/** Pontos de uma palavra acertada: quanto menos erros e mais letras, melhor. */
export function pontosDaForca(letras: number, erros: number): number {
  return 100 + (ERROS_DA_FORCA - erros) * 50 + letras * 10
}

export function sortearPalavras(nivel: NivelDoJogo, sorteio: Sorteio): string[] {
  return embaralhar(PALAVRAS_DA_FORCA[nivel], sorteio).slice(0, PALAVRAS_POR_PARTIDA)
}

// -----------------------------------------------------------------------------
// Caça-palavras
// -----------------------------------------------------------------------------
export const TAMANHO_DA_GRADE: Record<NivelDoJogo, number> = { facil: 8, medio: 10, dificil: 12 }
export const PALAVRAS_DO_CACA: Record<NivelDoJogo, number> = { facil: 5, medio: 7, dificil: 9 }

export const PALAVRAS_DO_CACA_PALAVRAS: string[] = [
  'LOOP', 'CÓDIGO', 'DADO', 'BUG', 'TECLA', 'LISTA', 'TEXTO', 'ERRO', 'REDE', 'MOUSE', 'VARIÁVEL', 'FUNÇÃO', 'PYTHON',
  'STRING', 'INTEIRO', 'ARQUIVO', 'TERMINAL', 'OPERADOR', 'BOOLEANO', 'ALGORITMO', 'COMPILADOR', 'BIBLIOTECA', 'RECURSÃO',
  'NAVEGADOR', 'INTERFACE', 'JAVASCRIPT', 'FLUXOGRAMA', 'REPOSITÓRIO',
]

type Direcao = readonly [number, number]
const DIRECOES: Record<NivelDoJogo, Direcao[]> = {
  facil: [[1, 0], [0, 1]],
  medio: [[1, 0], [0, 1], [-1, 0], [0, -1]],
  dificil: [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]],
}

export interface Posicao {
  linha: number
  coluna: number
}

export interface PalavraNaGrade {
  /** Palavra com acento, como aparece na lista. */
  palavra: string
  inicio: Posicao
  direcao: Direcao
}

export interface CacaPalavras {
  tamanho: number
  grade: string[][]
  palavras: PalavraNaGrade[]
}

export function celulasDaPalavra(p: PalavraNaGrade): Posicao[] {
  const n = normalizar(p.palavra).length
  return Array.from({ length: n }, (_, i) => ({ linha: p.inicio.linha + p.direcao[1] * i, coluna: p.inicio.coluna + p.direcao[0] * i }))
}

const ALFABETO = 'ABCDEFGHIJLMNOPQRSTUVXZ'

export function gerarCacaPalavras(nivel: NivelDoJogo, sorteio: Sorteio): CacaPalavras {
  const tamanho = TAMANHO_DA_GRADE[nivel]
  const direcoes = DIRECOES[nivel]
  const candidatas = embaralhar(PALAVRAS_DO_CACA_PALAVRAS.filter((p) => normalizar(p).length <= tamanho), sorteio)
  const grade: (string | null)[][] = Array.from({ length: tamanho }, () => new Array<string | null>(tamanho).fill(null))
  const colocadas: PalavraNaGrade[] = []
  for (const palavra of candidatas) {
    if (colocadas.length >= PALAVRAS_DO_CACA[nivel]) break
    const letras = normalizar(palavra)
    for (let tentativa = 0; tentativa < 80; tentativa++) {
      const direcao = direcoes[Math.floor(sorteio() * direcoes.length)] as Direcao
      const inicio = { linha: Math.floor(sorteio() * tamanho), coluna: Math.floor(sorteio() * tamanho) }
      const fim = { linha: inicio.linha + direcao[1] * (letras.length - 1), coluna: inicio.coluna + direcao[0] * (letras.length - 1) }
      if (fim.linha < 0 || fim.linha >= tamanho || fim.coluna < 0 || fim.coluna >= tamanho) continue
      let cabe = true
      for (let i = 0; i < letras.length && cabe; i++) {
        const atual = grade[inicio.linha + direcao[1] * i]?.[inicio.coluna + direcao[0] * i]
        if (atual && atual !== letras[i]) cabe = false
      }
      if (!cabe) continue
      for (let i = 0; i < letras.length; i++) (grade[inicio.linha + direcao[1] * i] as (string | null)[])[inicio.coluna + direcao[0] * i] = letras[i] as string
      colocadas.push({ palavra, inicio, direcao })
      break
    }
  }
  const cheia = grade.map((linha) => linha.map((c) => c ?? (ALFABETO[Math.floor(sorteio() * ALFABETO.length)] as string)))
  return { tamanho, grade: cheia, palavras: colocadas }
}

/** Células em linha reta entre dois cliques (horizontal, vertical ou diagonal), ou null. */
export function linhaEntre(a: Posicao, b: Posicao): Posicao[] | null {
  const dl = b.linha - a.linha
  const dc = b.coluna - a.coluna
  if (dl !== 0 && dc !== 0 && Math.abs(dl) !== Math.abs(dc)) return null
  const passos = Math.max(Math.abs(dl), Math.abs(dc))
  return Array.from({ length: passos + 1 }, (_, i) => ({
    linha: a.linha + Math.sign(dl) * i,
    coluna: a.coluna + Math.sign(dc) * i,
  }))
}

/** Qual palavra da grade foi marcada entre os dois cliques (nos dois sentidos), ou null. */
export function palavraMarcada(jogo: CacaPalavras, a: Posicao, b: Posicao): PalavraNaGrade | null {
  const linha = linhaEntre(a, b)
  if (!linha) return null
  const chave = (cs: Posicao[]) => cs.map((c) => `${c.linha},${c.coluna}`).join(';')
  const marcada = chave(linha)
  const invertida = chave([...linha].reverse())
  return (
    jogo.palavras.find((p) => {
      const k = chave(celulasDaPalavra(p))
      return k === marcada || k === invertida
    }) ?? null
  )
}

export function pontosDoCaca(nivel: NivelDoJogo, palavras: number, segundos: number): number {
  return palavras * 100 + Math.max(0, 100 * PALAVRAS_DO_CACA[nivel] - Math.floor(segundos))
}

// -----------------------------------------------------------------------------
// Banco: melhor pontuação e ranking (só quem entrou no ranking, só por apelido)
// -----------------------------------------------------------------------------
export interface Pontuacao {
  jogo: JogoId
  nivel: NivelDoJogo
  pontos: number
  partidas: number
}

export interface ResultadoSalvo {
  melhor: number
  recorde: boolean
}

export interface LinhaDoRankingDoJogo {
  posicao: number
  apelido: string
  escolhas: Escolhas
  pontos: number
  ehVoce: boolean
}

export async function carregarMinhasPontuacoes(): Promise<Pontuacao[]> {
  const { data, error } = await supabase().rpc('minhas_pontuacoes_jogos')
  if (error) throw error
  return data.map((l) => ({ jogo: l.jogo as JogoId, nivel: l.nivel as NivelDoJogo, pontos: l.pontos, partidas: l.partidas }))
}

export async function salvarPontuacao(jogo: JogoId, nivel: NivelDoJogo, pontos: number): Promise<ResultadoSalvo> {
  const { data, error } = await supabase().rpc('registrar_pontuacao_jogo', { p_jogo: jogo, p_nivel: nivel, p_pontos: pontos })
  if (error) throw error
  const r = data[0]
  return { melhor: r?.melhor ?? pontos, recorde: r?.recorde ?? false }
}

export async function carregarRankingDoJogo(turmaId: number, jogo: JogoId, nivel: NivelDoJogo): Promise<LinhaDoRankingDoJogo[]> {
  const { data, error } = await supabase().rpc('ranking_do_jogo', { p_turma_id: turmaId, p_jogo: jogo, p_nivel: nivel })
  if (error) throw error
  return data.map((l) => ({
    posicao: l.posicao,
    apelido: l.apelido,
    escolhas: { ...avatarPadrao('aluno'), ...limparEscolhas(l.escolhas) },
    pontos: l.pontos,
    ehVoce: l.eh_voce,
  }))
}

/** O banco manda até 10 linhas e, se a pessoa estiver abaixo, a linha dela por último. */
export function separarVoceNoJogo(linhas: LinhaDoRankingDoJogo[]): { top: LinhaDoRankingDoJogo[]; voce: LinhaDoRankingDoJogo | null } {
  const ultima = linhas[linhas.length - 1]
  if (linhas.length > 10 && ultima?.ehVoce) return { top: linhas.slice(0, -1), voce: ultima }
  return { top: linhas, voce: null }
}
