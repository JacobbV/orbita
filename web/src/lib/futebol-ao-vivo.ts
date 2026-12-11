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
  bola: [number, number]
  /** x, y, vx, vy, fx, fy de cada um dos 6 jogadores. */
  jogadores: number[][]
}

export const TOTAL_DE_JOGADORES = 6

export function criarInstantaneo(e: Estado): Record<string, unknown> {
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

export function equipeDe(k: number): Equipe {
  return k < 3 ? 'sol' : 'gelo'
}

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
  return typeof m.d === 'number' && Number.isInteger(m.d) && m.d >= 0 && m.d < 64 ? m.d : null
}
