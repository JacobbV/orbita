import type { NivelDoJogo, Sorteio } from './jogos.ts'

// Corrida Orbital: regras puras da corrida (sem desenho nem navegador).
// Distâncias em metros e tempo em segundos. A posição na largura da pista ("faixa")
// vai de -1 (borda esquerda) a 1 (borda direita).

export const VOLTAS = 3
export const PASSO = 1 / 60
const TRECHO = 4 // metros de cada pedaço da pista
const CONTAGEM = 3
/** Distância entre a câmera e o carro do jogador. */
export const RECUO_DA_CAMERA = 7.8

// -----------------------------------------------------------------------------
// Carros
// -----------------------------------------------------------------------------
export type CorDoCarro = 'ciano' | 'plasma' | 'estrela' | 'nebulosa' | 'verde' | 'branco'

export interface CarroDaCorrida {
  id: CorDoCarro
  nome: string
  /** De 0 a 10. A soma é a mesma em todos: nenhum carro é melhor que o outro. */
  velocidade: number
  aceleracao: number
  curva: number
}

export const CARROS: readonly CarroDaCorrida[] = [
  { id: 'ciano', nome: 'Cometa', velocidade: 8, aceleracao: 6, curva: 7 },
  { id: 'plasma', nome: 'Supernova', velocidade: 9, aceleracao: 7, curva: 5 },
  { id: 'estrela', nome: 'Meteoro', velocidade: 6, aceleracao: 9, curva: 6 },
  { id: 'nebulosa', nome: 'Nebulosa', velocidade: 6, aceleracao: 6, curva: 9 },
  { id: 'verde', nome: 'Aurora', velocidade: 7, aceleracao: 7, curva: 7 },
]

export function carroPorId(id: string | null | undefined): CarroDaCorrida {
  return CARROS.find((c) => c.id === id) ?? CARROS[0]!
}

// -----------------------------------------------------------------------------
// Pistas: o desenho do minimapa é a própria pista; as curvas saem dele.
// -----------------------------------------------------------------------------
export type Ponto = readonly [number, number]

interface InfoDaPista {
  nome: string
  descricao: string
  metros: number
  curvaMaxima: number
  /** Pontos do traçado num quadro de 120×72, no sentido da corrida. */
  tracado: readonly Ponto[]
}

export const PISTAS: Record<NivelDoJogo, InfoDaPista> = {
  facil: {
    nome: 'Anel de Saturno',
    descricao: 'Curvas abertas, bom para começar',
    metros: 1900,
    curvaMaxima: 0.007,
    tracado: [[20, 50], [24, 20], [60, 10], [96, 20], [100, 50], [60, 60]],
  },
  medio: {
    nome: 'Vale dos Cristais',
    descricao: 'Curvas em S, para os dois lados',
    metros: 2100,
    curvaMaxima: 0.01,
    tracado: [[14, 54], [14, 16], [44, 10], [54, 34], [74, 40], [80, 12], [104, 14], [106, 54], [60, 62]],
  },
  dificil: {
    nome: 'Cinturão de Asteroides',
    descricao: 'Curvas fechadas e pedras na pista',
    metros: 2200,
    curvaMaxima: 0.0125,
    tracado: [[12, 56], [16, 12], [36, 12], [42, 38], [56, 40], [60, 12], [82, 10], [86, 30], [106, 34], [104, 60], [70, 52], [44, 64]],
  },
}

export type TipoDeItem = 'moeda' | 'turbo' | 'pedra'
export interface ItemDaPista {
  tipo: TipoDeItem
  /** Metros desde a largada. */
  s: number
  faixa: number
}

export interface Pista {
  nivel: NivelDoJogo
  metros: number
  /** Curva de cada trecho (1/raio): positiva para a direita. */
  curvas: number[]
  /** Quanto a pista já virou até cada trecho, de 0 a 1 volta completa. */
  giro: number[]
  /** Traçado do minimapa, com pontos a distâncias iguais. */
  caminho: Ponto[]
  itens: ItemDaPista[]
}

function tracadoSuave(p: readonly Ponto[]): Ponto[] {
  const o: Ponto[] = []
  const n = p.length
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n]!
    const b = p[i]!
    const c = p[(i + 1) % n]!
    const d = p[(i + 2) % n]!
    for (let k = 0; k < 40; k++) {
      const t = k / 40
      const f = (e: 0 | 1) =>
        0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t)
      o.push([f(0), f(1)])
    }
  }
  return o
}

/** Pontos a distâncias iguais ao longo do traçado fechado. */
function redistribuir(p: Ponto[], quantos: number): Ponto[] {
  const acumulado = [0]
  for (let i = 1; i <= p.length; i++) {
    const a = p[i - 1]!
    const b = p[i % p.length]!
    acumulado.push(acumulado[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  const total = acumulado[p.length]!
  const o: Ponto[] = []
  let j = 0
  for (let i = 0; i < quantos; i++) {
    const alvo = (i / quantos) * total
    while (acumulado[j + 1]! < alvo) j++
    const t = (alvo - acumulado[j]!) / (acumulado[j + 1]! - acumulado[j]! || 1)
    const a = p[j]!
    const b = p[(j + 1) % p.length]!
    o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  }
  return o
}

function criarPista(nivel: NivelDoJogo): Pista {
  const info = PISTAS[nivel]
  const n = Math.round(info.metros / TRECHO)
  const caminho = redistribuir(tracadoSuave(info.tracado), n)
  const viradas = caminho.map((p, i) => {
    const a = caminho[(i - 1 + n) % n]!
    const c = caminho[(i + 1) % n]!
    let d = Math.atan2(c[1] - p[1], c[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0])
    if (d > Math.PI) d -= 2 * Math.PI
    if (d < -Math.PI) d += 2 * Math.PI
    return d
  })
  const JANELA = 9
  const curvas = viradas.map((_, i) => {
    let soma = 0
    for (let k = -JANELA; k <= JANELA; k++) soma += viradas[(i + k + n) % n]!
    const c = soma / (2 * JANELA + 1) / TRECHO
    return Math.max(-info.curvaMaxima, Math.min(info.curvaMaxima, c))
  })
  const total = curvas.reduce((t, c) => t + c, 0)
  let soma = 0
  const giro = curvas.map((c) => {
    const g = soma / total
    soma += c
    return g
  })

  const itens: ItemDaPista[] = []
  for (let s = 140, k = 0; s < info.metros - 60; s += 110, k++) {
    const faixa = [-0.5, 0.45, 0, 0.6, -0.15][k % 5]!
    if (k % 4 === 3) itens.push({ tipo: 'turbo', s, faixa })
    else for (let m = 0; m < 3; m++) itens.push({ tipo: 'moeda', s: s + m * 9, faixa })
    if (nivel === 'dificil' && k % 2 === 1) itens.push({ tipo: 'pedra', s: s + 55, faixa: [0.35, -0.6, 0.65, -0.2][(k >> 1) % 4]! })
  }
  return { nivel, metros: n * TRECHO, curvas, giro, caminho, itens }
}

const pistasProntas = new Map<NivelDoJogo, Pista>()
export function pistaDoNivel(nivel: NivelDoJogo): Pista {
  let p = pistasProntas.get(nivel)
  if (!p) pistasProntas.set(nivel, (p = criarPista(nivel)))
  return p
}

function indice(p: Pista, s: number): number {
  const n = p.curvas.length
  return ((Math.floor(s / TRECHO) % n) + n) % n
}
export const curvaEm = (p: Pista, s: number): number => p.curvas[indice(p, s)]!
export const pontoDoMapa = (p: Pista, s: number): Ponto => p.caminho[indice(p, s)]!
/** Quanto o horizonte já girou nesta posição (0 a 1), contínuo entre os trechos. */
export function giroEm(p: Pista, s: number): number {
  const i = indice(p, s)
  const a = p.giro[i]!
  const b = i + 1 < p.giro.length ? p.giro[i + 1]! : 1
  const resto = ((s % TRECHO) + TRECHO) % TRECHO
  return a + (b - a) * (resto / TRECHO)
}

// -----------------------------------------------------------------------------
// Corrida
// -----------------------------------------------------------------------------
export interface Entrada {
  esquerda: boolean
  direita: boolean
  freio: boolean
  turbo: boolean
}
export const SEM_ENTRADA: Readonly<Entrada> = { esquerda: false, direita: false, freio: false, turbo: false }

export interface Piloto {
  nome: string
  cor: CorDoCarro
  /** Metros andados desde a largada (negativo: atrás da linha). */
  s: number
  faixa: number
  v: number
  /** Só os rivais: faixa que quer ocupar e velocidade de cruzeiro. */
  alvo: number
  cruzeiro: number
  proximaTroca: number
  chegada: number | null
}

export interface Estado {
  nivel: NivelDoJogo
  carro: CarroDaCorrida
  /** Contagem regressiva; a corrida começa em zero. */
  contagem: number
  tempo: number
  eu: Piloto
  rivais: Piloto[]
  turbo: number
  usandoTurbo: boolean
  /** Até quando vale o impulso das setas amarelas do chão. */
  impulsoAte: number
  batidas: number
  protegidoAte: number
  moedas: number
  /** Itens já pegos, no formato "volta:índice". */
  pegos: Set<string>
  voltas: number[]
  aviso: string
  avisoAte: number
  fim: boolean
}

const RIVAIS = ['Nova', 'Órion', 'Lira', 'Vega', 'Zênite']
const CORES: CorDoCarro[] = ['plasma', 'verde', 'estrela', 'nebulosa', 'branco', 'ciano']

/** Velocidade de cruzeiro (m/s) do rival mais lento e do mais rápido. */
const RITMO: Record<NivelDoJogo, readonly [number, number]> = {
  facil: [47, 55.5],
  medio: [52.5, 60],
  dificil: [52, 58],
}

export function novaCorrida(nivel: NivelDoJogo, carro: CarroDaCorrida, sorteio: Sorteio = Math.random): Estado {
  const cores = CORES.filter((c) => c !== carro.id)
  const [lento, rapido] = RITMO[nivel]
  const piloto = (nome: string, cor: CorDoCarro, s: number, faixa: number, cruzeiro: number): Piloto => ({
    nome,
    cor,
    s,
    faixa,
    v: 0,
    alvo: faixa,
    cruzeiro,
    proximaTroca: 2 + sorteio() * 3,
    chegada: null,
  })
  return {
    nivel,
    carro,
    contagem: CONTAGEM,
    tempo: 0,
    eu: piloto('Você', carro.id, -44, 0.45, 0),
    // Nova larga na frente e é a mais rápida; a pessoa larga em último.
    rivais: RIVAIS.map((nome, i) => piloto(nome, cores[i]!, -4 - i * 8, i % 2 ? 0.45 : -0.45, rapido - ((rapido - lento) * i) / 4 + (sorteio() - 0.5))),
    turbo: 0.5,
    usandoTurbo: false,
    impulsoAte: 0,
    batidas: 0,
    protegidoAte: 0,
    moedas: 0,
    pegos: new Set(),
    voltas: [],
    aviso: '',
    avisoAte: 0,
    fim: false,
  }
}

export const velocidadeMaxima = (c: CarroDaCorrida) => 54 + c.velocidade * 0.6
export const EXTRA_DO_TURBO = 13

export const voltaAtual = (e: Estado, p: Piloto = e.eu): number =>
  Math.min(VOLTAS, Math.max(1, Math.floor(p.s / pistaDoNivel(e.nivel).metros) + 1))

export function lugar(e: Estado): number {
  return 1 + e.rivais.filter((r) => (r.chegada !== null && e.eu.chegada !== null ? r.chegada < e.eu.chegada : r.s > e.eu.s)).length
}

function avisar(e: Estado, texto: string, segundos = 1.2) {
  e.aviso = texto
  e.avisoAte = e.tempo + segundos
}

function bater(e: Estado, novaVelocidade: number) {
  e.eu.v = Math.min(e.eu.v, novaVelocidade)
  e.batidas++
  e.protegidoAte = e.tempo + 1.2
  e.impulsoAte = 0
  avisar(e, 'BATEU!')
}

const aproximar = (de: number, para: number, quanto: number) => (de < para ? Math.min(para, de + quanto) : Math.max(para, de - quanto))

/** Avança a corrida em `dt` segundos. */
export function passo(e: Estado, ent: Entrada, dt: number, sorteio: Sorteio = Math.random) {
  if (e.fim) return
  if (e.contagem > 0) {
    e.contagem = Math.max(0, e.contagem - dt)
    if (e.contagem === 0) avisar(e, 'JÁ!', 1)
    return
  }
  const pista = pistaDoNivel(e.nivel)
  e.tempo += dt
  if (e.aviso && e.tempo > e.avisoAte) e.aviso = ''
  andarComJogador(e, ent, dt, pista)
  for (const r of e.rivais) andarComRival(e, r, dt, pista, sorteio)
  encostar(e)
  cruzarLinha(e, pista)
}

function andarComJogador(e: Estado, ent: Entrada, dt: number, pista: Pista) {
  const { eu, carro } = e
  const antes = eu.s
  const fora = Math.abs(eu.faixa) > 1.08
  e.usandoTurbo = ent.turbo && e.turbo > 0 && !ent.freio && !fora
  if (e.usandoTurbo) e.turbo = Math.max(0, e.turbo - dt * 0.32)
  else e.turbo = Math.min(1, e.turbo + dt * 0.025)
  const impulso = e.usandoTurbo || e.tempo < e.impulsoAte
  let limite = velocidadeMaxima(carro) + (impulso ? EXTRA_DO_TURBO : 0)
  if (fora) limite = 24
  if (ent.freio) eu.v = Math.max(8, eu.v - 42 * dt)
  else if (eu.v > limite) eu.v = Math.max(limite, eu.v - (fora ? 48 : 16) * dt)
  else {
    // perto do máximo o carro ganha velocidade mais devagar
    const forca = (9 + carro.aceleracao * 1.3 + (impulso ? 12 : 0)) * (1.15 - 0.9 * (eu.v / limite))
    eu.v = Math.min(limite, eu.v + forca * dt)
  }
  eu.s += eu.v * dt

  const ritmo = Math.min(1, eu.v / 30)
  const volante = (ent.direita ? 1 : 0) - (ent.esquerda ? 1 : 0)
  eu.faixa += volante * (1.45 + carro.curva * 0.05) * ritmo * dt
  // A curva empurra o carro para fora; quem tem mais "curva" segura melhor.
  eu.faixa -= curvaEm(pista, eu.s) * eu.v * eu.v * (0.036 - carro.curva * 0.0012) * dt
  eu.faixa = Math.max(-1.6, Math.min(1.6, eu.faixa))

  const volta = Math.floor(eu.s / pista.metros)
  pista.itens.forEach((it, i) => {
    const s = it.s + volta * pista.metros
    if (s <= antes || s > eu.s) return
    const chave = `${volta}:${i}`
    if (e.pegos.has(chave)) return
    const perto = Math.abs(eu.faixa - it.faixa)
    if (it.tipo === 'moeda' && perto < 0.36) {
      e.pegos.add(chave)
      e.moedas++
      e.turbo = Math.min(1, e.turbo + 0.07)
    } else if (it.tipo === 'turbo' && perto < 0.4) {
      e.impulsoAte = e.tempo + 1.3
      avisar(e, 'IMPULSO!', 0.9)
    } else if (it.tipo === 'pedra' && perto < 0.38 && e.tempo > e.protegidoAte) {
      bater(e, 18)
    }
  })
}

function andarComRival(e: Estado, r: Piloto, dt: number, pista: Pista, sorteio: Sorteio) {
  // Quem está muito longe do jogador muda um pouco o ritmo, para a corrida ficar disputada.
  const distancia = r.s - e.eu.s
  const ajuste = 1 - Math.max(-0.05, Math.min(0.05, distancia / 4000))
  const naCurva = 1 - Math.min(0.08, Math.abs(curvaEm(pista, r.s)) * 7)
  let limite = r.cruzeiro * ajuste * naCurva

  if (e.tempo > r.proximaTroca) {
    r.alvo = [-0.6, -0.2, 0.2, 0.6][Math.floor(sorteio() * 4)] ?? 0
    r.proximaTroca = e.tempo + 2.5 + sorteio() * 3.5
  }
  for (const o of [e.eu, ...e.rivais]) {
    if (o === r) continue
    const d = o.s - r.s
    if (d > 0 && d < 16 && Math.abs(o.faixa - r.faixa) < 0.5 && o.v < r.v + 2) {
      r.alvo = o.faixa > 0 ? o.faixa - 0.75 : o.faixa + 0.75
      if (d < 7) limite = Math.min(limite, o.v)
    }
  }
  const naVolta = ((r.s % pista.metros) + pista.metros) % pista.metros
  for (const it of pista.itens) {
    if (it.tipo === 'pedra' && it.s - naVolta > 0 && it.s - naVolta < 55 && Math.abs(it.faixa - r.alvo) < 0.5) r.alvo = it.faixa > 0 ? it.faixa - 0.7 : it.faixa + 0.7
  }
  r.v = aproximar(r.v, limite, (r.v < limite ? 17 * (1.15 - 0.9 * (r.v / r.cruzeiro)) : 20) * dt)
  r.faixa = aproximar(r.faixa, r.alvo, 0.7 * dt)
  r.s += r.v * dt
}

/** Encostar em um rival: quem vem de trás perde velocidade. */
function encostar(e: Estado) {
  const { eu } = e
  for (const r of e.rivais) {
    const d = r.s - eu.s
    if (Math.abs(d) > 4 || Math.abs(r.faixa - eu.faixa) > 0.42) continue
    if (d >= 0 && eu.v > r.v) {
      if (e.tempo > e.protegidoAte) bater(e, r.v * 0.72)
      else eu.v = Math.min(eu.v, r.v)
    } else if (d < 0 && r.v > eu.v) r.v = eu.v * 0.8
    // Afasta os dois para não ficarem grudados.
    eu.faixa += (eu.faixa >= r.faixa ? 1 : -1) * 0.02
  }
}

function cruzarLinha(e: Estado, pista: Pista) {
  const total = pista.metros * VOLTAS
  for (const r of e.rivais) if (r.chegada === null && r.s >= total) r.chegada = e.tempo - (r.s - total) / Math.max(1, r.v)
  const feitas = Math.floor(e.eu.s / pista.metros)
  if (feitas > e.voltas.length) {
    const agora = e.tempo - (e.eu.s - feitas * pista.metros) / Math.max(1, e.eu.v)
    e.voltas.push(agora - e.voltas.reduce((t, v) => t + v, 0))
    if (feitas >= VOLTAS) {
      e.eu.chegada = agora
      e.fim = true
    } else avisar(e, feitas === VOLTAS - 1 ? 'ÚLTIMA VOLTA!' : `VOLTA ${feitas + 1}`, 1.6)
  }
}

// -----------------------------------------------------------------------------
// Fim da corrida
// -----------------------------------------------------------------------------
export interface LinhaDaChegada {
  lugar: number
  nome: string
  cor: CorDoCarro
  tempo: number
  ehVoce: boolean
}

export interface ResultadoDaCorrida {
  lugar: number
  pontos: number
  tempo: number
  melhorVolta: number
  batidas: number
  moedas: number
  classificacao: LinhaDaChegada[]
}

const PONTOS_DO_LUGAR = [1000, 800, 650, 500, 400, 300]
/** Tempo (s) a partir do qual não há bônus. Cada segundo mais rápido vale 10 pontos. */
const TEMPO_BASE: Record<NivelDoJogo, number> = { facil: 135, medio: 145, dificil: 150 }

export function pontosDaCorrida(nivel: NivelDoJogo, posicao: number, tempo: number, moedas: number, batidas: number): number {
  const base = PONTOS_DO_LUGAR[posicao - 1] ?? 300
  const bonus = Math.max(0, Math.round((TEMPO_BASE[nivel] - tempo) * 10))
  return Math.max(50, Math.min(10000, base + bonus + moedas * 5 - batidas * 10))
}

export function resultado(e: Estado): ResultadoDaCorrida {
  const total = pistaDoNivel(e.nivel).metros * VOLTAS
  const tempo = e.eu.chegada ?? e.tempo
  const linhas = [
    { nome: 'Você', cor: e.eu.cor, tempo, ehVoce: true },
    // Quem ainda não chegou recebe o tempo que faria no ritmo dele.
    ...e.rivais.map((r) => ({ nome: r.nome, cor: r.cor, tempo: r.chegada ?? Math.max(tempo + 0.1, e.tempo + (total - r.s) / (r.cruzeiro * 0.96)), ehVoce: false })),
  ].sort((a, b) => a.tempo - b.tempo)
  const classificacao = linhas.map((l, i) => ({ ...l, lugar: i + 1 }))
  const posicao = classificacao.find((l) => l.ehVoce)?.lugar ?? 6
  return {
    lugar: posicao,
    pontos: pontosDaCorrida(e.nivel, posicao, tempo, e.moedas, e.batidas),
    tempo,
    melhorVolta: Math.min(...(e.voltas.length ? e.voltas : [tempo])),
    batidas: e.batidas,
    moedas: e.moedas,
    classificacao,
  }
}

export function formatarTempo(segundos: number): string {
  const decimos = Math.max(0, Math.floor(segundos * 10 + 1e-6))
  const min = Math.floor(decimos / 600)
  const seg = Math.floor(decimos / 10) % 60
  return `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}.${decimos % 10}`
}

export const resumoDaCorrida = (r: ResultadoDaCorrida) => `Você chegou em ${r.lugar}º lugar, em ${formatarTempo(r.tempo)}.`
