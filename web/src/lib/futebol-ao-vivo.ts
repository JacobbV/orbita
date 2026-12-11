import { CAMPO, type Entrada, type Estado, type Equipe } from './futebol'
import { texto } from './ao-vivo'

// Futebol ao vivo entre dois alunos. O dono da partida (Sol) roda o jogo e
// manda o estado 12 vezes por segundo; o colega (Gelo) só desenha e manda as
// teclas quando elas mudam (e meio em meio segundo, para dizer que está ali). O estado viaja em formato curto: números em listas.

export interface InstantaneoDoJogo {
  partida: string
  /** Segundos de jogo (anima o passo dos bonecos). */
  tempo: number
  restante: number
  sol: number
  gelo: number
  pausa: boolean
  fim: boolean
  aviso: string
  controlado: number
  controladoGelo: number
  /** O dono saiu da tela (app minimizado): a partida está pausada. */
  ausente: boolean
  bola: [number, number]
  /** x, y, vx, vy, fx, fy de cada um dos 6 jogadores. */
  jogadores: number[][]
}

export const TOTAL_DE_JOGADORES = 6

export function criarInstantaneo(e: Estado, ausente = false): Record<string, unknown> {
  const r = (n: number) => Math.round(n * 10) / 10
  return {
    t: r(e.tempo),
    r: r(e.restante),
    s: e.sol,
    g: e.gelo,
    p: e.pausa > 0 ? 1 : 0,
    f: e.fim ? 1 : 0,
    a: e.aviso,
    c: e.controlado,
    cg: e.controladoGelo,
    ...(ausente ? { au: 1 } : {}),
    b: [r(e.bola.x), r(e.bola.y)],
    j: e.jogadores.map((j) => [r(j.x), r(j.y), r(j.vx), r(j.vy), j.fx, j.fy]),
  }
}

const numero = (v: unknown, min: number, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null)

/** Lê o estado recebido; null se não for um jogo válido da partida esperada. */
export function lerInstantaneo(bruto: unknown, partida: string, quem: string): InstantaneoDoJogo | null {
  if (!bruto || typeof bruto !== 'object') return null
  const m = bruto as Record<string, unknown>
  if (m.partida !== partida || m.quem !== quem) return null
  const d = m.d as Record<string, unknown> | undefined
  if (!d || typeof d !== 'object') return null
  const tempo = numero(d.t, 0, 100000)
  const restante = numero(d.r, 0, 1000)
  const sol = numero(d.s, 0, 99)
  const gelo = numero(d.g, 0, 99)
  const controlado = numero(d.c, -1, 5)
  const controladoGelo = numero(d.cg, -1, 5)
  const b = d.b
  const j = d.j
  if (tempo === null || restante === null || sol === null || gelo === null || controlado === null || controladoGelo === null) return null
  if (!Array.isArray(b) || b.length !== 2 || numero(b[0], -50, CAMPO.largura + 50) === null || numero(b[1], -50, CAMPO.altura + 50) === null) return null
  if (!Array.isArray(j) || j.length !== TOTAL_DE_JOGADORES) return null
  const jogadores: number[][] = []
  for (const linha of j as unknown[]) {
    if (!Array.isArray(linha) || linha.length !== 6) return null
    const v = linha.map((n, i) => numero(n, i < 2 ? -50 : -400, i < 2 ? 400 : 400))
    if (v.some((n) => n === null)) return null
    jogadores.push(v as number[])
  }
  return {
    partida,
    tempo,
    restante,
    sol,
    gelo,
    pausa: d.p === 1,
    fim: d.f === 1,
    aviso: typeof d.a === 'string' ? d.a.slice(0, 60) : '',
    controlado,
    controladoGelo,
    ausente: d.au === 1,
    bola: [b[0] as number, b[1] as number],
    jogadores,
  }
}

/** Pinta o instantâneo recebido num Estado, para o mesmo desenho do jogo local. */
export function aplicarInstantaneo(e: Estado, i: InstantaneoDoJogo, suave = 1): void {
  const lerp = (a: number, b: number) => a + (b - a) * suave
  e.tempo = i.tempo
  e.restante = i.restante
  e.sol = i.sol
  e.gelo = i.gelo
  e.pausa = i.pausa ? 1 : 0
  e.fim = i.fim
  e.aviso = i.aviso
  e.controlado = i.controlado
  e.controladoGelo = i.controladoGelo
  e.bola.x = lerp(e.bola.x, i.bola[0])
  e.bola.y = lerp(e.bola.y, i.bola[1])
  i.jogadores.forEach((v, k) => {
    const j = e.jogadores[k]
    if (!j) return
    j.x = lerp(j.x, v[0] as number)
    j.y = lerp(j.y, v[1] as number)
    j.vx = v[2] as number
    j.vy = v[3] as number
    j.fx = v[4] as number
    j.fy = v[5] as number
  })
}

/** Uma foto recebida e a hora local em que chegou. */
export interface FotoRecebida {
  em: number
  i: InstantaneoDoJogo
}

/** Quanto o colega vê o jogo atrasado, para ter sempre duas fotos entre as quais misturar. */
export const ATRASO_DO_DESENHO_MS = 110
export const MAX_FOTOS = 8

/** Guarda a foto nova (em ordem de chegada) e joga fora as velhas. */
export function guardarFoto(fotos: FotoRecebida[], i: InstantaneoDoJogo, em: number): void {
  const ultima = fotos[fotos.length - 1]
  // Fotos fora de ordem (tempo de jogo menor) não servem para misturar.
  if (ultima && i.tempo <= ultima.i.tempo && !i.fim && !i.ausente) return
  fotos.push({ em, i })
  while (fotos.length > MAX_FOTOS) fotos.shift()
}

/**
 * Escolhe as duas fotos ao redor de `agora - atraso` e quanto misturar (0 a 1).
 * Sem foto mais nova que esse momento, fica na última (sem adivinhar o futuro).
 */
export function fotosParaDesenhar(fotos: FotoRecebida[], agora: number, atraso = ATRASO_DO_DESENHO_MS): { a: InstantaneoDoJogo; b: InstantaneoDoJogo; f: number } | null {
  if (fotos.length === 0) return null
  const alvo = agora - atraso
  for (let k = fotos.length - 1; k > 0; k--) {
    const b = fotos[k] as FotoRecebida
    const a = fotos[k - 1] as FotoRecebida
    if (a.em <= alvo && alvo <= b.em) {
      const f = b.em > a.em ? (alvo - a.em) / (b.em - a.em) : 1
      return { a: a.i, b: b.i, f }
    }
  }
  const primeira = fotos[0] as FotoRecebida
  const ultima = fotos[fotos.length - 1] as FotoRecebida
  if (alvo < primeira.em) return { a: primeira.i, b: primeira.i, f: 1 }
  return { a: ultima.i, b: ultima.i, f: 1 }
}

/** Desenha no Estado a mistura de duas fotos: posições no meio do caminho, o resto da mais nova. */
export function misturarFotos(e: Estado, a: InstantaneoDoJogo, b: InstantaneoDoJogo, f: number): void {
  aplicarInstantaneo(e, b)
  const mix = (x: number, y: number) => x + (y - x) * f
  // Depois de um gol a bola volta ao meio: não desenha a viagem.
  const pulo = Math.hypot(a.bola[0] - b.bola[0], a.bola[1] - b.bola[1]) > 60
  if (pulo) return
  e.tempo = mix(a.tempo, b.tempo)
  e.bola.x = mix(a.bola[0], b.bola[0])
  e.bola.y = mix(a.bola[1], b.bola[1])
  b.jogadores.forEach((v, k) => {
    const j = e.jogadores[k]
    const u = a.jogadores[k]
    if (!j || !u) return
    j.x = mix(u[0] as number, v[0] as number)
    j.y = mix(u[1] as number, v[1] as number)
  })
}

export function equipeDe(k: number): Equipe {
  return k < 3 ? 'sol' : 'gelo'
}

/** Bit extra das teclas: o colega saiu da tela (app minimizado). */
export const BIT_AUSENTE = 64

/** As teclas viajam num número só: um bit para cada. */
export function entradaParaBits(e: Entrada): number {
  return (e.esquerda ? 1 : 0) | (e.direita ? 2 : 0) | (e.cima ? 4 : 0) | (e.baixo ? 8 : 0) | (e.chute ? 16 : 0) | (e.passe ? 32 : 0)
}

export function bitsParaEntrada(b: number): Entrada {
  return { esquerda: (b & 1) !== 0, direita: (b & 2) !== 0, cima: (b & 4) !== 0, baixo: (b & 8) !== 0, chute: (b & 16) !== 0, passe: (b & 32) !== 0 }
}

export function lerEntrada(bruto: unknown, partida: string, quem: string): number | null {
  if (!bruto || typeof bruto !== 'object') return null
  const m = bruto as Record<string, unknown>
  if (m.partida !== partida || m.quem !== quem || texto(m.partida, 64) === null) return null
  return typeof m.d === 'number' && Number.isInteger(m.d) && m.d >= 0 && m.d < 128 ? m.d : null
}
