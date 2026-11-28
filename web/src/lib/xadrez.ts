import type { NivelDoJogo, Sorteio } from './jogos'

// Xadrez completo (roque, en passant, promoção, xeque-mate e afogamento) e um
// computador simples. As brancas são a equipe Sol; as pretas, a equipe Gelo.
// A regra é pura (sem tela), para poder ser testada.

export type Cor = 'b' | 'p'
export type Tipo = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export interface Peca {
  tipo: Tipo
  cor: Cor
}
export type Tabuleiro = (Peca | null)[]

/** Casas de 0 (a8) a 63 (h1): linha = índice >> 3 (0 = fileira 8), coluna = índice & 7. */
export interface Lance {
  de: number
  para: number
  promocao?: Tipo
  /** Roque, en passant ou avanço duplo. */
  especial?: 'roque' | 'passant' | 'duplo'
}

export interface Roques {
  bK: boolean
  bQ: boolean
  pK: boolean
  pQ: boolean
}

export interface Estado {
  tabuleiro: Tabuleiro
  vez: Cor
  roques: Roques
  passant: number | null
  /** Meios-lances desde a última captura ou movimento de peão. */
  meioLances: number
  lances: number
}

export type Situacao = 'jogando' | 'xeque-mate' | 'afogamento' | 'empate'

const INICIO: Tipo[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r']

export function estadoInicial(): Estado {
  const t: Tabuleiro = new Array(64).fill(null)
  INICIO.forEach((tipo, c) => {
    t[c] = { tipo, cor: 'p' }
    t[8 + c] = { tipo: 'p', cor: 'p' }
    t[48 + c] = { tipo: 'p', cor: 'b' }
    t[56 + c] = { tipo, cor: 'b' }
  })
  return { tabuleiro: t, vez: 'b', roques: { bK: true, bQ: true, pK: true, pQ: true }, passant: null, meioLances: 0, lances: 0 }
}

export const nomeDaCasa = (i: number) => 'abcdefgh'[i & 7] + String(8 - (i >> 3))
export const casaDe = (nome: string) => (8 - Number(nome[1])) * 8 + 'abcdefgh'.indexOf(nome[0] as string)

const CAVALO = [-17, -15, -10, -6, 6, 10, 15, 17]
const REI = [-9, -8, -7, -1, 1, 7, 8, 9]
const RETAS = [-8, -1, 1, 8]
const DIAGONAIS = [-9, -7, 7, 9]

function dentro(de: number, para: number): boolean {
  if (para < 0 || para > 63) return false
  // Evita dar a volta no tabuleiro: a coluna muda no máximo 2.
  return Math.abs((de & 7) - (para & 7)) <= 2
}

function ataca(t: Tabuleiro, alvo: number, por: Cor): boolean {
  const dir = por === 'b' ? 1 : -1 // brancas atacam para cima (índice menor): o peão atacante está uma fileira abaixo
  for (const dc of [-1, 1]) {
    const origem = alvo + 8 * dir + dc
    if (origem >= 0 && origem < 64 && Math.abs((origem & 7) - (alvo & 7)) === 1) {
      const p = t[origem]
      if (p && p.cor === por && p.tipo === 'p') return true
    }
  }
  for (const d of CAVALO) {
    const o = alvo + d
    if (dentro(alvo, o) && Math.abs((o & 7) - (alvo & 7)) + Math.abs((o >> 3) - (alvo >> 3)) === 3) {
      const p = t[o]
      if (p && p.cor === por && p.tipo === 'n') return true
    }
  }
  for (const d of REI) {
    const o = alvo + d
    if (o >= 0 && o < 64 && Math.abs((o & 7) - (alvo & 7)) <= 1) {
      const p = t[o]
      if (p && p.cor === por && p.tipo === 'k') return true
    }
  }
  const varre = (passos: number[], tipos: Tipo[]) => {
    for (const d of passos) {
      let o = alvo
      for (;;) {
        const anterior = o
        o += d
        if (o < 0 || o > 63) break
        if (Math.abs((o & 7) - (anterior & 7)) > 1) break
        const p = t[o]
        if (p) {
          if (p.cor === por && tipos.includes(p.tipo)) return true
          break
        }
      }
    }
    return false
  }
  return varre(RETAS, ['r', 'q']) || varre(DIAGONAIS, ['b', 'q'])
}

function acharRei(t: Tabuleiro, cor: Cor): number {
  return t.findIndex((p) => p?.tipo === 'k' && p.cor === cor)
}

export function emXeque(e: Estado, cor: Cor = e.vez): boolean {
  const r = acharRei(e.tabuleiro, cor)
  return r >= 0 && ataca(e.tabuleiro, r, cor === 'b' ? 'p' : 'b')
}

function lancesDaPeca(e: Estado, de: number): Lance[] {
  const t = e.tabuleiro
  const p = t[de] as Peca
  const out: Lance[] = []
  const adicionar = (para: number, extra: Partial<Lance> = {}) => out.push({ de, para, ...extra })
  if (p.tipo === 'p') {
    const dir = p.cor === 'b' ? -8 : 8
    const inicial = p.cor === 'b' ? 6 : 1
    const ultima = p.cor === 'b' ? 0 : 7
    const promove = (para: number) => para >> 3 === ultima
    const frente = de + dir
    if (frente >= 0 && frente < 64 && !t[frente]) {
      if (promove(frente)) for (const pr of ['q', 'r', 'b', 'n'] as Tipo[]) adicionar(frente, { promocao: pr })
      else adicionar(frente)
      const duplo = de + 2 * dir
      if (de >> 3 === inicial && !t[duplo]) adicionar(duplo, { especial: 'duplo' })
    }
    for (const dc of [-1, 1]) {
      const para = frente + dc
      if (para < 0 || para > 63 || Math.abs((para & 7) - (de & 7)) !== 1) continue
      const alvo = t[para]
      if (alvo && alvo.cor !== p.cor) {
        if (promove(para)) for (const pr of ['q', 'r', 'b', 'n'] as Tipo[]) adicionar(para, { promocao: pr })
        else adicionar(para)
      } else if (!alvo && para === e.passant) adicionar(para, { especial: 'passant' })
    }
    return out
  }
  if (p.tipo === 'n' || p.tipo === 'k') {
    for (const d of p.tipo === 'n' ? CAVALO : REI) {
      const para = de + d
      if (!dentro(de, para)) continue
      if (p.tipo === 'n' && Math.abs((para & 7) - (de & 7)) + Math.abs((para >> 3) - (de >> 3)) !== 3) continue
      if (p.tipo === 'k' && Math.abs((para & 7) - (de & 7)) > 1) continue
      const alvo = t[para]
      if (!alvo || alvo.cor !== p.cor) adicionar(para)
    }
    if (p.tipo === 'k') {
      const linha = p.cor === 'b' ? 56 : 0
      const inimiga = p.cor === 'b' ? 'p' : 'b'
      const k = p.cor === 'b' ? e.roques.bK : e.roques.pK
      const q = p.cor === 'b' ? e.roques.bQ : e.roques.pQ
      if (de === linha + 4 && !ataca(t, de, inimiga)) {
        if (k && !t[linha + 5] && !t[linha + 6] && t[linha + 7]?.tipo === 'r' && !ataca(t, linha + 5, inimiga) && !ataca(t, linha + 6, inimiga)) adicionar(linha + 6, { especial: 'roque' })
        if (q && !t[linha + 3] && !t[linha + 2] && !t[linha + 1] && t[linha]?.tipo === 'r' && !ataca(t, linha + 3, inimiga) && !ataca(t, linha + 2, inimiga)) adicionar(linha + 2, { especial: 'roque' })
      }
    }
    return out
  }
  const passos = p.tipo === 'r' ? RETAS : p.tipo === 'b' ? DIAGONAIS : [...RETAS, ...DIAGONAIS]
  for (const d of passos) {
    let o = de
    for (;;) {
      const anterior = o
      o += d
      if (o < 0 || o > 63 || Math.abs((o & 7) - (anterior & 7)) > 1) break
      const alvo = t[o]
      if (!alvo) adicionar(o)
      else {
        if (alvo.cor !== p.cor) adicionar(o)
        break
      }
    }
  }
  return out
}

/** Aplica o lance (sem conferir se é legal) e devolve um estado novo. */
export function aplicar(e: Estado, l: Lance): Estado {
  const t = e.tabuleiro.slice()
  const p = t[l.de] as Peca
  const captura = t[l.para] !== null || l.especial === 'passant'
  t[l.para] = l.promocao ? { tipo: l.promocao, cor: p.cor } : p
  t[l.de] = null
  if (l.especial === 'passant') t[l.para + (p.cor === 'b' ? 8 : -8)] = null
  if (l.especial === 'roque') {
    const linha = p.cor === 'b' ? 56 : 0
    if (l.para === linha + 6) {
      t[linha + 5] = t[linha + 7] as Peca
      t[linha + 7] = null
    } else {
      t[linha + 3] = t[linha] as Peca
      t[linha] = null
    }
  }
  const roques = { ...e.roques }
  if (p.tipo === 'k') {
    if (p.cor === 'b') roques.bK = roques.bQ = false
    else roques.pK = roques.pQ = false
  }
  for (const c of [l.de, l.para]) {
    if (c === 63) roques.bK = false
    if (c === 56) roques.bQ = false
    if (c === 7) roques.pK = false
    if (c === 0) roques.pQ = false
  }
  return {
    tabuleiro: t,
    vez: e.vez === 'b' ? 'p' : 'b',
    roques,
    passant: l.especial === 'duplo' ? (l.de + l.para) / 2 : null,
    meioLances: p.tipo === 'p' || captura ? 0 : e.meioLances + 1,
    lances: e.lances + (e.vez === 'p' ? 1 : 0),
  }
}

/** Todos os lances legais de quem joga (ou só os de uma casa). */
export function lancesLegais(e: Estado, de?: number): Lance[] {
  const out: Lance[] = []
  for (let i = 0; i < 64; i++) {
    const p = e.tabuleiro[i]
    if (!p || p.cor !== e.vez || (de !== undefined && de !== i)) continue
    for (const l of lancesDaPeca(e, i)) {
      const depois = aplicar(e, l)
      if (!emXeque(depois, p.cor)) out.push(l)
    }
  }
  return out
}

function material(t: Tabuleiro): { cavalosEBispos: number; outras: number } {
  let cavalosEBispos = 0
  let outras = 0
  for (const p of t) {
    if (!p || p.tipo === 'k') continue
    if (p.tipo === 'n' || p.tipo === 'b') cavalosEBispos++
    else outras++
  }
  return { cavalosEBispos, outras }
}

export function situacao(e: Estado): Situacao {
  if (lancesLegais(e).length === 0) return emXeque(e) ? 'xeque-mate' : 'afogamento'
  const m = material(e.tabuleiro)
  if (e.meioLances >= 100 || (m.outras === 0 && m.cavalosEBispos <= 1)) return 'empate'
  return 'jogando'
}

// -----------------------------------------------------------------------------
// Computador
// -----------------------------------------------------------------------------
const VALOR: Record<Tipo, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }

function avaliar(e: Estado): number {
  // Pontuação do ponto de vista de quem joga: material e controle do centro.
  let s = 0
  e.tabuleiro.forEach((p, i) => {
    if (!p) return
    const linha = i >> 3
    const coluna = i & 7
    const centro = 3.5 - Math.max(Math.abs(coluna - 3.5), Math.abs(linha - 3.5)) / 1
    const avanco = p.tipo === 'p' ? (p.cor === 'b' ? 6 - linha : linha - 1) * 4 : 0
    const v = VALOR[p.tipo] + (p.tipo === 'p' || p.tipo === 'n' || p.tipo === 'b' ? centro * 4 : 0) + avanco
    s += p.cor === e.vez ? v : -v
  })
  return s
}

function ordenar(e: Estado, lances: Lance[]): Lance[] {
  const nota = (l: Lance) => (e.tabuleiro[l.para] ? VALOR[(e.tabuleiro[l.para] as Peca).tipo] * 10 - VALOR[(e.tabuleiro[l.de] as Peca).tipo] : 0) + (l.promocao ? 800 : 0)
  return [...lances].sort((a, b) => nota(b) - nota(a))
}

function busca(e: Estado, prof: number, alfa: number, beta: number): number {
  const lances = lancesLegais(e)
  if (lances.length === 0) return emXeque(e) ? -100000 - prof : 0
  if (prof === 0) return avaliar(e)
  let melhor = -Infinity
  for (const l of ordenar(e, lances)) {
    const v = -busca(aplicar(e, l), prof - 1, -beta, -alfa)
    if (v > melhor) melhor = v
    if (melhor > alfa) alfa = melhor
    if (alfa >= beta) break
  }
  return melhor
}

const PROFUNDIDADE: Record<NivelDoJogo, number> = { facil: 1, medio: 2, dificil: 3 }

/** Escolhe um lance. No nível fácil o computador erra de propósito de vez em quando. */
export function melhorLance(e: Estado, nivel: NivelDoJogo, sorteio: Sorteio): Lance | null {
  const lances = lancesLegais(e)
  if (lances.length === 0) return null
  if (nivel === 'facil' && sorteio() < 0.3) return lances[Math.floor(sorteio() * lances.length)] as Lance
  let melhor: Lance = lances[0] as Lance
  let nota = -Infinity
  for (const l of ordenar(e, lances)) {
    const v = -busca(aplicar(e, l), PROFUNDIDADE[nivel] - 1, -Infinity, Infinity) + sorteio() * 3
    if (v > nota) {
      nota = v
      melhor = l
    }
  }
  return melhor
}

export const PONTOS_BASE: Record<NivelDoJogo, number> = { facil: 300, medio: 600, dificil: 1000 }

/** Vitória: base mais bônus por rapidez; empate: um terço da base; derrota: zero. */
export function pontosDoXadrez(nivel: NivelDoJogo, resultado: 'ganhou' | 'empate' | 'perdeu', lancesFeitos: number): number {
  if (resultado === 'perdeu') return 0
  if (resultado === 'empate') return Math.round(PONTOS_BASE[nivel] / 3)
  return PONTOS_BASE[nivel] + Math.max(0, 200 - lancesFeitos * 2)
}
