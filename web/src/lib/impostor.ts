import { embaralhar, type NivelDoJogo, type Sorteio } from './jogos'

// Impostor na nave: você é tripulante de uma nave infectada. Faça as 6 tarefas
// de código, fuja do impostor (um dos 4 colegas, controlado pelo computador),
// relate corpos e vote na reunião. Regras puras, sem tela, para poder testar.

// Mapa grande (480×300 passos): 11 salas em 3 fileiras, ligadas por corredores largos.
// A tela mostra só um pedaço e a câmera segue o jogador (veja lib/pixelArt/cenas/impostor.ts).
export const LARGURA = 480
export const ALTURA = 300
export const VELOCIDADE = 46
export const ALCANCE_TAREFA = 14
export const ALCANCE_CORPO = 22
export const ALCANCE_ABATE = 15
export const VISAO = 48
export const TOTAL_TAREFAS = 6

export interface Retangulo {
  x: number
  y: number
  w: number
  h: number
}

export interface Sala {
  id: string
  nome: string
  area: Retangulo
  /** Ponto onde fica o console da tarefa. */
  tarefa: { x: number; y: number }
  /** Ponto de parada dos tripulantes na sala. */
  no: string
}

// Colunas (x): 10, 135, 260, 385, com 80 de largura. Fileiras (y): 15, 125, 235, com 50 de altura.
// O Refeitório ocupa as duas colunas do meio da fileira do centro e é onde todos começam.
function sala(id: string, nome: string, x: number, y: number, w: number, h: number, tx: number, ty: number): Sala {
  return { id, nome, area: { x, y, w, h }, tarefa: { x: x + tx, y: y + ty }, no: id }
}

export const SALAS: Sala[] = [
  sala('lab', 'Laboratório', 10, 15, 80, 50, 16, 11),
  sala('ponte', 'Ponte', 135, 15, 80, 50, 64, 11),
  sala('comunicacao', 'Comunicação', 260, 15, 80, 50, 16, 11),
  sala('eletrica', 'Elétrica', 385, 15, 80, 50, 64, 11),
  sala('armazem', 'Armazém', 10, 125, 80, 50, 16, 40),
  sala('refeitorio', 'Refeitório', 135, 120, 205, 60, 186, 48),
  sala('escudos', 'Escudos', 385, 125, 80, 50, 64, 40),
  sala('motor', 'Motor', 10, 235, 80, 50, 16, 40),
  sala('reator', 'Reator', 135, 235, 80, 50, 64, 40),
  sala('oxigenio', 'Oxigênio', 260, 235, 80, 50, 16, 40),
  sala('enfermaria', 'Enfermaria', 385, 235, 80, 50, 64, 40),
]

export const CORREDORES: Retangulo[] = [
  // fileira de cima
  { x: 90, y: 30, w: 45, h: 20 },
  { x: 215, y: 30, w: 45, h: 20 },
  { x: 340, y: 30, w: 45, h: 20 },
  // fileira do meio
  { x: 90, y: 140, w: 45, h: 20 },
  { x: 340, y: 140, w: 45, h: 20 },
  // fileira de baixo
  { x: 90, y: 250, w: 45, h: 20 },
  { x: 340, y: 250, w: 45, h: 20 },
  // de cima para o meio
  { x: 40, y: 65, w: 20, h: 60 },
  { x: 165, y: 65, w: 20, h: 55 },
  { x: 290, y: 65, w: 20, h: 55 },
  { x: 415, y: 65, w: 20, h: 60 },
  // do meio para baixo
  { x: 40, y: 175, w: 20, h: 60 },
  { x: 165, y: 180, w: 20, h: 55 },
  { x: 290, y: 180, w: 20, h: 55 },
  { x: 415, y: 175, w: 20, h: 60 },
]

// Onde dá para pisar: a faixa de cima de cada sala é a parede (o boneco não sobe nela) e os
// corredores verticais entram um pouco na sala de baixo para continuar ligados.
const PAREDE_DE_CIMA = 7
export const AREAS_ANDAVEIS: Retangulo[] = [
  ...SALAS.map(({ area: a }) => ({ x: a.x, y: a.y + PAREDE_DE_CIMA, w: a.w, h: a.h - PAREDE_DE_CIMA })),
  ...CORREDORES.map((c) => (c.h > c.w ? { ...c, h: c.h + PAREDE_DE_CIMA + 1 } : c)),
]

interface No {
  x: number
  y: number
  vizinhos: string[]
}

// Um nó no centro de cada sala; o Refeitório ganha dois nós extras na boca dos corredores (rB e rC).
const NOS: Record<string, No> = {
  lab: { x: 50, y: 40, vizinhos: ['ponte', 'armazem'] },
  ponte: { x: 175, y: 40, vizinhos: ['lab', 'comunicacao', 'rB'] },
  comunicacao: { x: 300, y: 40, vizinhos: ['ponte', 'eletrica', 'rC'] },
  eletrica: { x: 425, y: 40, vizinhos: ['comunicacao', 'escudos'] },
  armazem: { x: 50, y: 150, vizinhos: ['lab', 'rB', 'motor'] },
  refeitorio: { x: 237, y: 150, vizinhos: ['rB', 'rC'] },
  rB: { x: 175, y: 150, vizinhos: ['refeitorio', 'ponte', 'armazem', 'reator'] },
  rC: { x: 300, y: 150, vizinhos: ['refeitorio', 'comunicacao', 'escudos', 'oxigenio'] },
  escudos: { x: 425, y: 150, vizinhos: ['eletrica', 'rC', 'enfermaria'] },
  motor: { x: 50, y: 260, vizinhos: ['armazem', 'reator'] },
  reator: { x: 175, y: 260, vizinhos: ['motor', 'rB'] },
  oxigenio: { x: 300, y: 260, vizinhos: ['rC', 'enfermaria'] },
  enfermaria: { x: 425, y: 260, vizinhos: ['oxigenio', 'escudos'] },
}

export function vizinhosDoNo(id: string): string[] {
  return [...((NOS[id] as No | undefined)?.vizinhos ?? [])]
}

export function salaPorId(id: string): Sala {
  return SALAS.find((s) => s.id === id) as Sala
}

export function posicaoDoNo(id: string): { x: number; y: number } {
  const n = NOS[id] as No
  return { x: n.x, y: n.y }
}

export function podeAndar(x: number, y: number): boolean {
  return AREAS_ANDAVEIS.some((a) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h)
}

export function salaEm(x: number, y: number): Sala | null {
  return SALAS.find((s) => x >= s.area.x && x <= s.area.x + s.area.w && y >= s.area.y && y <= s.area.y + s.area.h) ?? null
}

function noMaisPerto(x: number, y: number): string {
  let melhor = 'refeitorio'
  let menor = Infinity
  for (const [id, n] of Object.entries(NOS)) {
    const d = (n.x - x) ** 2 + (n.y - y) ** 2
    if (d < menor) {
      menor = d
      melhor = id
    }
  }
  return melhor
}

/** Caminho mais curto (em nós) entre dois nós, sem contar o de partida. */
export function caminho(de: string, para: string): string[] {
  if (de === para) return []
  const veio = new Map<string, string>()
  const fila = [de]
  veio.set(de, de)
  while (fila.length) {
    const atual = fila.shift() as string
    if (atual === para) break
    for (const v of (NOS[atual] as No).vizinhos) {
      if (!veio.has(v)) {
        veio.set(v, atual)
        fila.push(v)
      }
    }
  }
  if (!veio.has(para)) return []
  const rota: string[] = []
  for (let c = para; c !== de; c = veio.get(c) as string) rota.unshift(c)
  return rota
}

// -----------------------------------------------------------------------------
// Perguntas das tarefas
// -----------------------------------------------------------------------------
export interface Pergunta {
  texto: string
  codigo: string
  opcoes: string[]
  certa: number
}

export const PERGUNTAS: Pergunta[] = [
  { texto: 'O que este código imprime?', codigo: 'x = 3\nprint(x * 2)', opcoes: ['6', '32', 'x * 2'], certa: 0 },
  { texto: 'Qual palavra repete um bloco enquanto a condição for verdadeira?', codigo: '___ contador < 5:\n    contador += 1', opcoes: ['if', 'while', 'def'], certa: 1 },
  { texto: 'Como se escreve um comentário em Python?', codigo: '___ isto é um comentário', opcoes: ['//', '#', '<!--'], certa: 1 },
  { texto: 'Qual é o tipo do valor "olá"?', codigo: 'type("olá")', opcoes: ['int', 'float', 'str'], certa: 2 },
  { texto: 'O que este código imprime?', codigo: 'for i in range(3):\n    print(i)', opcoes: ['1 2 3', '0 1 2', '0 1 2 3'], certa: 1 },
  { texto: 'Qual operador dá o resto da divisão?', codigo: 'print(7 ___ 3)  # 1', opcoes: ['%', '/', '//'], certa: 0 },
  { texto: 'Qual palavra cria uma função?', codigo: '___ somar(a, b):\n    return a + b', opcoes: ['for', 'def', 'print'], certa: 1 },
  { texto: 'Qual é o resultado?', codigo: 'print(len("nave"))', opcoes: ['3', '4', '5'], certa: 1 },
  { texto: 'Qual condição testa se n é igual a 10?', codigo: 'if n ___ 10:\n    print("dez")', opcoes: ['=', '==', '=>'], certa: 1 },
  { texto: 'Qual tag HTML cria um parágrafo?', codigo: '<___>Olá, tripulação!</___>', opcoes: ['p', 'h1', 'a'], certa: 0 },
  { texto: 'O que este código imprime?', codigo: 'lista = [4, 7, 9]\nprint(lista[1])', opcoes: ['4', '7', '9'], certa: 1 },
  { texto: 'Qual propriedade CSS muda a cor do texto?', codigo: 'p { ___: blue; }', opcoes: ['color', 'background', 'font-size'], certa: 0 },
]

// -----------------------------------------------------------------------------
// Estado da partida
// -----------------------------------------------------------------------------
export const NOMES_DOS_COLEGAS = ['Cometa', 'Nebulosa', 'Pulsar', 'Quasar']

export type Fase = 'jogando' | 'tarefa' | 'reuniao' | 'fim'
export type Desfecho = 'ganhou' | 'perdeu'

export interface Tripulante {
  nome: string
  x: number
  y: number
  vx: number
  vy: number
  vivo: boolean
  /** Rota de nós que o computador segue. */
  rota: string[]
  /** Segundos de espera ou de trabalho. */
  espera: number
  /** Sala onde está trabalhando (para concluir a tarefa). */
  trabalhando: string | null
}

export interface Corpo {
  de: number
  x: number
  y: number
  sala: string
}

export interface Reuniao {
  /** Quem foi achado; null quando o corpo não existe (reunião de emergência). */
  corpoDe: number
  sala: string
  falas: { quem: number; texto: string }[]
  /** Resultado da votação, depois de votar. */
  votos: (number | null)[] | null
  expulso: number | null
}

export interface Estado {
  fase: Fase
  desfecho: Desfecho | null
  motivo: string
  tempo: number
  jogadores: Tripulante[]
  impostor: number
  corpos: Corpo[]
  tarefas: { sala: string; pergunta: number; feita: boolean; por: number | null }[]
  /** Segundos até o impostor poder atacar. */
  recarga: number
  reuniao: Reuniao | null
  /** Quem cada tripulante via perto do corpo quando ele caiu. */
  testemunhas: Record<number, number[]>
  aviso: string
}

export interface Entrada {
  esquerda: boolean
  direita: boolean
  cima: boolean
  baixo: boolean
}
export const SEM_ENTRADA: Entrada = { esquerda: false, direita: false, cima: false, baixo: false }

export const RECARGA: Record<NivelDoJogo, number> = { facil: 28, medio: 20, dificil: 13 }
const PROBABILIDADE_DE_TAREFA: Record<NivelDoJogo, number> = { facil: 0.6, medio: 0.45, dificil: 0.3 }
const TEMPO_DE_TRABALHO = 4

export function novoEstado(sorteio: Sorteio): Estado {
  const ordem = embaralhar(PERGUNTAS.map((_, i) => i), sorteio).slice(0, TOTAL_TAREFAS)
  // As tarefas caem em salas sorteadas a cada partida (nunca no Refeitório, onde todos começam).
  const salasDasTarefas = embaralhar(SALAS.filter((s) => s.id !== 'refeitorio').map((s) => s.id), sorteio).slice(0, TOTAL_TAREFAS)
  const partida = posicaoDoNo('refeitorio')
  const jogadores: Tripulante[] = ['Você', ...NOMES_DOS_COLEGAS].map((nome, i) => ({
    nome,
    x: partida.x + (i - 2) * 9,
    y: partida.y + (i % 2 ? 4 : -4),
    vx: 0,
    vy: 0,
    vivo: true,
    rota: [],
    espera: i * 0.7,
    trabalhando: null,
  }))
  return {
    fase: 'jogando',
    desfecho: null,
    motivo: '',
    tempo: 0,
    jogadores,
    impostor: 1 + Math.floor(sorteio() * NOMES_DOS_COLEGAS.length),
    corpos: [],
    tarefas: salasDasTarefas.map((sala, i) => ({ sala, pergunta: ordem[i] as number, feita: false, por: null })),
    recarga: 12,
    reuniao: null,
    testemunhas: {},
    aviso: '',
  }
}

export function tripulantesVivos(e: Estado): number[] {
  return e.jogadores.flatMap((j, i) => (j.vivo ? [i] : []))
}

function distancia(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function terminar(e: Estado, desfecho: Desfecho, motivo: string) {
  e.fase = 'fim'
  e.desfecho = desfecho
  e.motivo = motivo
}

function conferirFim(e: Estado) {
  if (e.fase === 'fim') return
  if (!e.jogadores[0]?.vivo) return terminar(e, 'perdeu', 'Você foi eliminado.')
  if (!(e.jogadores[e.impostor] as Tripulante).vivo) return terminar(e, 'ganhou', 'O impostor foi descoberto!')
  if (e.tarefas.every((t) => t.feita)) return terminar(e, 'ganhou', 'Todas as tarefas da nave foram feitas!')
  const tripulantes = tripulantesVivos(e).filter((i) => i !== e.impostor).length
  if (tripulantes <= 1) return terminar(e, 'perdeu', 'Sobrou só um tripulante: o impostor tomou a nave.')
}

export function tarefasFeitasPor(e: Estado, quem: number): number {
  return e.tarefas.filter((t) => t.por === quem).length
}

export function pontosDoImpostor(nivel: NivelDoJogo, desfecho: Desfecho, tarefasDoJogador: number, segundos: number): number {
  const mult = nivel === 'facil' ? 1 : nivel === 'medio' ? 1.5 : 2
  if (desfecho === 'perdeu') return Math.round(tarefasDoJogador * 30 * mult)
  return Math.round((400 + tarefasDoJogador * 40 + Math.max(0, 240 - segundos)) * mult)
}

// -----------------------------------------------------------------------------
// Tarefas e corpos
// -----------------------------------------------------------------------------
/** Tarefa pendente ao alcance do jogador, ou null. */
export function tarefaPerto(e: Estado): number | null {
  const eu = e.jogadores[0] as Tripulante
  if (!eu.vivo) return null
  const i = e.tarefas.findIndex((t) => !t.feita && distancia(eu, salaPorId(t.sala).tarefa) <= ALCANCE_TAREFA)
  return i >= 0 ? i : null
}

export function corpoPerto(e: Estado): number | null {
  const eu = e.jogadores[0] as Tripulante
  const i = e.corpos.findIndex((c) => distancia(eu, c) <= ALCANCE_CORPO)
  return i >= 0 ? i : null
}

export function abrirTarefa(e: Estado): number | null {
  if (e.fase !== 'jogando') return null
  const t = tarefaPerto(e)
  if (t === null) return null
  e.fase = 'tarefa'
  return t
}

export function fecharTarefa(e: Estado, tarefa: number, resposta: number | null): boolean {
  if (e.fase !== 'tarefa') return false
  e.fase = 'jogando'
  const t = e.tarefas[tarefa]
  if (!t || t.feita || resposta === null) return false
  const certa = (PERGUNTAS[t.pergunta] as Pergunta).certa === resposta
  if (certa) {
    t.feita = true
    t.por = 0
    e.aviso = 'Tarefa feita!'
    conferirFim(e)
  } else {
    e.aviso = 'Resposta errada. Tente de novo.'
  }
  return certa
}

// -----------------------------------------------------------------------------
// Movimento
// -----------------------------------------------------------------------------
function andar(j: Tripulante, dx: number, dy: number, dt: number) {
  const nx = j.x + dx * VELOCIDADE * dt
  const ny = j.y + dy * VELOCIDADE * dt
  if (podeAndar(nx, ny)) {
    j.x = nx
    j.y = ny
  } else if (podeAndar(nx, j.y)) j.x = nx
  else if (podeAndar(j.x, ny)) j.y = ny
  j.vx = dx
  j.vy = dy
}

function seguirRota(j: Tripulante, dt: number) {
  const alvo = j.rota[0]
  if (alvo === undefined) {
    j.vx = 0
    j.vy = 0
    return
  }
  const p = posicaoDoNo(alvo)
  const d = distancia(j, p)
  if (d < 1.5) {
    j.x = p.x
    j.y = p.y
    j.rota.shift()
    return
  }
  const dx = (p.x - j.x) / d
  const dy = (p.y - j.y) / d
  const passo = Math.min(d, VELOCIDADE * 0.9 * dt)
  j.x += dx * passo
  j.y += dy * passo
  j.vx = dx
  j.vy = dy
}

function escolherDestino(e: Estado, j: Tripulante, sorteio: Sorteio) {
  const de = noMaisPerto(j.x, j.y)
  const salas = SALAS.filter((s) => s.no !== de)
  const sala = salas[Math.floor(sorteio() * salas.length)] as Sala
  j.rota = caminho(de, sala.no)
  j.trabalhando = null
  void e
}

function matar(e: Estado, vitima: number) {
  const v = e.jogadores[vitima] as Tripulante
  v.vivo = false
  v.vx = 0
  v.vy = 0
  const sala = salaEm(v.x, v.y)?.id ?? 'refeitorio'
  e.corpos.push({ de: vitima, x: v.x, y: v.y, sala })
  e.testemunhas[vitima] = e.jogadores.flatMap((o, i) => (i !== vitima && o.vivo && distancia(o, v) <= VISAO * 1.6 ? [i] : []))
  e.recarga = 0
}

function passoDoImpostor(e: Estado, nivel: NivelDoJogo, sorteio: Sorteio, dt: number) {
  const imp = e.jogadores[e.impostor] as Tripulante
  if (!imp.vivo) return
  e.recarga = Math.max(0, e.recarga - dt)
  if (e.recarga > 0) return
  const alvos = tripulantesVivos(e).filter((i) => i !== e.impostor)
  let melhor = -1
  let menor = Infinity
  for (const i of alvos) {
    const d = distancia(imp, e.jogadores[i] as Tripulante)
    if (d < menor) {
      menor = d
      melhor = i
    }
  }
  if (melhor < 0) return
  const alvo = e.jogadores[melhor] as Tripulante
  if (menor <= ALCANCE_ABATE) {
    const testemunhas = alvos.filter((i) => i !== melhor && distancia(e.jogadores[i] as Tripulante, alvo) <= VISAO)
    if (testemunhas.length === 0 || (nivel === 'dificil' && testemunhas.length === 1 && sorteio() < 0.3)) {
      matar(e, melhor)
      imp.rota = []
      imp.espera = 1.5
    }
    return
  }
  // Caça: segue a vítima mais próxima de vez em quando.
  if (imp.rota.length === 0 || sorteio() < dt * 0.4) {
    imp.rota = caminho(noMaisPerto(imp.x, imp.y), noMaisPerto(alvo.x, alvo.y))
    imp.trabalhando = null
  }
}

/** Avança a simulação. Só mexe em quem está jogando (fase "jogando"). */
export function passo(e: Estado, entrada: Entrada, dt: number, nivel: NivelDoJogo, sorteio: Sorteio) {
  if (e.fase !== 'jogando') return
  e.tempo += dt
  const eu = e.jogadores[0] as Tripulante
  const dx = (entrada.direita ? 1 : 0) - (entrada.esquerda ? 1 : 0)
  const dy = (entrada.baixo ? 1 : 0) - (entrada.cima ? 1 : 0)
  if (dx || dy) {
    const n = Math.hypot(dx, dy)
    andar(eu, dx / n, dy / n, dt)
  } else {
    eu.vx = 0
    eu.vy = 0
  }
  for (let i = 1; i < e.jogadores.length; i++) {
    const j = e.jogadores[i] as Tripulante
    if (!j.vivo) continue
    if (j.espera > 0) {
      j.espera -= dt
      j.vx = 0
      j.vy = 0
      if (j.trabalhando && j.espera <= 0) {
        const t = e.tarefas.find((k) => k.sala === j.trabalhando)
        if (t && !t.feita && i !== e.impostor && sorteio() < PROBABILIDADE_DE_TAREFA[nivel]) {
          t.feita = true
          t.por = i
        }
        j.trabalhando = null
      }
      continue
    }
    if (j.rota.length === 0) {
      const sala = salaEm(j.x, j.y)
      if (sala && sorteio() < 0.8 && !j.trabalhando) {
        j.trabalhando = sala.id
        j.espera = TEMPO_DE_TRABALHO
        continue
      }
      escolherDestino(e, j, sorteio)
      continue
    }
    seguirRota(j, dt)
  }
  passoDoImpostor(e, nivel, sorteio, dt)
  if (e.aviso && Math.floor(e.tempo * 2) % 8 === 0 && sorteio() < 0.02) e.aviso = ''
  conferirFim(e)
}

// -----------------------------------------------------------------------------
// Reunião
// -----------------------------------------------------------------------------
/** O jogador relata o corpo mais próximo. Devolve false se não houver corpo ao alcance. */
export function relatarCorpo(e: Estado, sorteio: Sorteio): boolean {
  if (e.fase !== 'jogando') return false
  const i = corpoPerto(e)
  if (i === null) return false
  const corpo = e.corpos[i] as Corpo
  const sala = salaPorId(corpo.sala).nome
  const falas: Reuniao['falas'] = []
  const imp = e.impostor
  const vivos = tripulantesVivos(e).filter((k) => k !== 0)
  for (const k of vivos) {
    const viu = (e.testemunhas[corpo.de] ?? []).includes(k) && k !== imp
    if (viu && e.testemunhas[corpo.de]?.includes(imp) === true && sorteio() < 0.85) {
      falas.push({ quem: k, texto: `Vi ${nomeDe(e, imp)} perto do corpo, na sala ${sala}.` })
    } else if (k === imp) {
      const inocentes = vivos.filter((o) => o !== imp)
      const acusado = inocentes[Math.floor(sorteio() * inocentes.length)]
      falas.push({ quem: k, texto: acusado === undefined ? 'Eu não vi nada.' : `Acho que foi ${nomeDe(e, acusado)}. Estava sozinho por aí.` })
    } else {
      falas.push({ quem: k, texto: sorteio() < 0.5 ? 'Eu não vi nada.' : 'Estava fazendo uma tarefa, não vi quem foi.' })
    }
  }
  e.fase = 'reuniao'
  e.reuniao = { corpoDe: corpo.de, sala: corpo.sala, falas, votos: null, expulso: null }
  return true
}

export function nomeDe(e: Estado, i: number): string {
  return (e.jogadores[i] as Tripulante).nome
}

/** Fecha a votação. voto = índice de quem você acusa, ou null para pular. */
export function votar(e: Estado, voto: number | null, sorteio: Sorteio) {
  const r = e.reuniao
  if (e.fase !== 'reuniao' || !r || r.votos) return
  const vivos = tripulantesVivos(e)
  const votos: (number | null)[] = e.jogadores.map(() => null)
  votos[0] = voto !== null && vivos.includes(voto) && voto !== 0 ? voto : null
  for (const k of vivos) {
    if (k === 0) continue
    const fala = r.falas.find((f) => f.quem === k)
    const acusadoNaFala = e.jogadores.findIndex((j, idx) => idx !== k && fala?.texto.includes(j.nome) === true)
    const outros = vivos.filter((o) => o !== k)
    if (k === e.impostor) {
      const inocentes = outros.filter((o) => o !== e.impostor)
      votos[k] = sorteio() < 0.25 ? null : (inocentes[Math.floor(sorteio() * inocentes.length)] ?? null)
    } else if (acusadoNaFala >= 0 && sorteio() < 0.9) votos[k] = acusadoNaFala
    else {
      // Quem não viu nada confia na maioria das falas que acusam alguém.
      const acusados = r.falas.flatMap((f) => (f.quem === k ? [] : [e.jogadores.findIndex((j, idx) => idx !== f.quem && f.texto.includes(j.nome))])).filter((a) => a >= 0 && a !== k)
      votos[k] = acusados.length && sorteio() < 0.6 ? (acusados[Math.floor(sorteio() * acusados.length)] as number) : sorteio() < 0.5 ? null : (outros[Math.floor(sorteio() * outros.length)] ?? null)
    }
  }
  const contagem = new Map<number, number>()
  for (const v of votos) if (v !== null) contagem.set(v, (contagem.get(v) ?? 0) + 1)
  let expulso: number | null = null
  let maior = 0
  let empate = false
  for (const [i, n] of contagem) {
    if (n > maior) {
      maior = n
      expulso = i
      empate = false
    } else if (n === maior) empate = true
  }
  if (empate) expulso = null
  r.votos = votos
  r.expulso = expulso
  if (expulso !== null) {
    ;(e.jogadores[expulso] as Tripulante).vivo = false
  }
  conferirFim(e)
}

/** Depois de ver o resultado, todos voltam para o refeitório e o jogo segue. */
export function retomar(e: Estado) {
  if (e.fase !== 'reuniao' || !e.reuniao?.votos) return
  e.corpos = []
  e.reuniao = null
  const base = posicaoDoNo('refeitorio')
  e.jogadores.forEach((j, i) => {
    j.x = base.x + (i - 2) * 9
    j.y = base.y + (i % 2 ? 4 : -4)
    j.rota = []
    j.espera = 1 + i * 0.5
    j.trabalhando = null
    j.vx = 0
    j.vy = 0
  })
  e.recarga = 10
  e.fase = 'jogando'
}

export function resumoDoImpostor(e: Estado): string {
  const feitas = tarefasFeitasPor(e, 0)
  const impostor = nomeDe(e, e.impostor)
  return `${e.motivo} O impostor era ${impostor}. Você fez ${feitas} ${feitas === 1 ? 'tarefa' : 'tarefas'}.`
}
