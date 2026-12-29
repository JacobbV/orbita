// Esquadrão Órbita: regras do jogo de naves, sem tela (testáveis).
// Coordenadas da tela de 480×270; z é a distância (1 = na altura da nave do aluno).
import type { NivelDoJogo, Sorteio } from './jogos'

export const ONDAS = [
  { drone: 12, zigue: 0 },
  { drone: 18, zigue: 0 },
  { drone: 14, zigue: 4 },
  { drone: 18, zigue: 7 },
  { drone: 18, zigue: 10 },
]

export const NIVEIS_DA_NAVE: Record<NivelDoJogo, { escudo: number; vel: number; onda: number; tiro: number; chefe: number }> = {
  facil: { escudo: 14, vel: 0.8, onda: 0.75, tiro: 1.5, chefe: 0.7 },
  medio: { escudo: 12, vel: 1, onda: 1, tiro: 1, chefe: 1 },
  dificil: { escudo: 10, vel: 1.3, onda: 1.3, tiro: 0.7, chefe: 1.4 },
}

/** O banco aceita no máximo esta pontuação. */
export const PONTOS_MAXIMOS = 10000

export const PERGUNTAS: Array<[string, boolean]> = [
  ['7 % 2 == 1', true],
  ['10 // 3 == 4', false],
  ['len("nave") == 4', true],
  ['3 > 2 and 1 > 5', false],
  ['"2" + "3" == "23"', true],
  ['not True or False', false],
  ['2 ** 3 == 8', true],
  ['5 != 5', false],
]

export interface Entrada {
  esquerda: boolean
  direita: boolean
  cima: boolean
  baixo: boolean
  tiro: boolean
  /** Deslocamento do arrasto desde o último passo. */
  dx: number
  dy: number
  /** No toque, o tiro sai sozinho quando há alvo na mira. */
  toque: boolean
}

export const semEntrada = (): Entrada => ({ esquerda: false, direita: false, cima: false, baixo: false, tiro: false, dx: 0, dy: 0, toque: false })

export interface Ponto {
  x: number
  y: number
}
interface NoEspaco {
  z: number
  fx: number
  fy: number
}
export interface Inimigo extends NoEspaco {
  tipo: 'drone' | 'zigue'
  base: number
  vida: number
  fase: number
  recarga: number
  idade: number
  pisca: number
}
export interface Parte {
  dx: number
  dy: number
  vida: number
  nucleo: boolean
}
export interface Chefe extends NoEspaco {
  /** Qual dos três ataques vem agora: eles se repetem sempre na mesma ordem. */
  ataque: number
  recarga: number
  partes: Parte[]
  total: number
  pisca: number
}
export type Alvo = Ponto & { r: number } & ({ inimigo: Inimigo; parte?: undefined } | { parte: Parte; inimigo?: undefined })
export interface Bala {
  x: number
  y: number
  z: number
  z0: number
  de: Ponto
  para: Ponto
  /** Atraso antes de sair (rajada do chefe). */
  espera: number
}
export interface Raio {
  x0: number
  y0: number
  x1: number
  y1: number
  t: number
  alvo: Alvo | null
}
export interface Brilho extends Ponto {
  vx: number
  vy: number
  t: number
  cor: number
}
export type TipoDeItem = 'escudo' | 'duplo' | 'missil'
export type Item = NoEspaco & { tipo: TipoDeItem }

export interface Estado {
  nivel: NivelDoJogo
  nave: { x: number; y: number; inc: number; giro: number; recarga: number }
  escudo: number
  onda: number
  pontos: number
  seguidos: number
  misseis: number
  duplo: number
  inimigos: Inimigo[]
  balas: Bala[]
  raios: Raio[]
  foguetes: Array<Ponto & { alvo: Alvo; t: number }>
  brilhos: Brilho[]
  itens: Item[]
  fila: Array<Inimigo['tipo']>
  proximo: number
  portais: { z: number; texto: string; certo: boolean } | null
  chefe: Chefe | null
  aviso: string
  tAviso: number
  tremor: number
  t: number
  trava: Alvo | null
  /** Contagem depois de vencer ou ser abatido, antes de encerrar. */
  contagem: number
  venceu: boolean
  fim: boolean
}

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const entre = (s: Sorteio, a: number, b: number) => a + s() * (b - a)

export const projetar = (o: NoEspaco): Ponto => ({ x: 240 + (o.fx - 240) / o.z, y: 112 + (o.fy - 112) / o.z })
export const mira = (e: Estado): Ponto => ({ x: 240 + (e.nave.x - 240) * 1.05, y: 100 + (e.nave.y - 190) * 0.95 })
export const posicaoDaParte = (c: Chefe, p: Parte): Ponto => {
  const o = projetar(c)
  return { x: o.x + (p.dx * 2.1) / c.z, y: o.y + p.dy / c.z }
}

function pontuar(e: Estado, n: number) {
  e.pontos = Math.min(PONTOS_MAXIMOS, e.pontos + n)
}
function avisar(e: Estado, texto: string, segundos = 2) {
  e.aviso = texto
  e.tAviso = segundos
}

export function novoEstado(nivel: NivelDoJogo): Estado {
  const e: Estado = {
    nivel,
    nave: { x: 240, y: 205, inc: 0, giro: -1, recarga: 0 },
    escudo: NIVEIS_DA_NAVE[nivel].escudo,
    onda: 0,
    pontos: 0,
    seguidos: 0,
    misseis: 3,
    duplo: 0,
    inimigos: [],
    balas: [],
    raios: [],
    foguetes: [],
    brilhos: [],
    itens: [],
    fila: [],
    proximo: 0,
    portais: null,
    chefe: null,
    aviso: '',
    tAviso: 0,
    tremor: 0,
    t: 0,
    trava: null,
    contagem: 0,
    venceu: false,
    fim: false,
  }
  chamarOnda(e, () => 0.5)
  return e
}

export function chamarOnda(e: Estado, sorteio: Sorteio) {
  const o = ONDAS[e.onda]
  if (!o) return
  const m = NIVEIS_DA_NAVE[e.nivel].onda
  const fila: Estado['fila'] = Array.from({ length: Math.round(o.drone * m) }, () => 'drone')
  for (let i = 0; i < Math.round(o.zigue * m); i++) fila.splice(Math.floor(entre(sorteio, 0, fila.length)), 0, 'zigue')
  e.fila = fila
  e.proximo = 1.2
  avisar(e, `ONDA ${e.onda + 1}/${ONDAS.length}`)
}

function criarInimigo(e: Estado, s: Sorteio, tipo: Inimigo['tipo'], deslocamento = 0) {
  const zigue = tipo === 'zigue'
  const fx = zigue ? entre(s, 70, 410) : limitar(e.nave.x + entre(s, -150, 150) + deslocamento, 30, 450)
  const fy = zigue ? entre(s, 40, 150) : limitar(e.nave.y + entre(s, -70, 30), 40, 230)
  e.inimigos.push({ tipo, z: 7, fx, fy, base: fx, vida: zigue ? 3 : 1, fase: entre(s, 0, 6), recarga: entre(s, 1, 2.5), idade: 0, pisca: 0 })
}

export function criarChefe(e: Estado) {
  const m = NIVEIS_DA_NAVE[e.nivel].chefe
  const v = (n: number) => Math.round(n * m)
  const partes: Parte[] = [
    { dx: -52, dy: 2, vida: v(14), nucleo: false },
    { dx: 52, dy: 2, vida: v(14), nucleo: false },
    { dx: 0, dy: 2, vida: v(30), nucleo: true },
  ]
  e.chefe = { z: 6, fx: 240, fy: 116, ataque: 0, recarga: 3, partes, total: partes.reduce((t, p) => t + p.vida, 0), pisca: 0 }
  avisar(e, 'NAVE LOOP', 3)
}

/** O que dá para acertar agora. No chefe, o núcleo só abre depois das duas torres. */
export function alvos(e: Estado): Alvo[] {
  const lista: Alvo[] = e.inimigos.filter((i) => i.z < 5).map((i) => ({ ...projetar(i), r: 42 / i.z, inimigo: i }))
  const c = e.chefe
  if (c && c.z < 2.2) {
    const torres = c.partes.filter((p) => !p.nucleo && p.vida > 0)
    for (const p of torres.length ? torres : c.partes.filter((q) => q.nucleo && q.vida > 0)) lista.push({ ...posicaoDaParte(c, p), r: 14, parte: p })
  }
  return lista
}

function explodir(e: Estado, s: Sorteio, p: Ponto, n: number, cor = -1) {
  for (let i = 0; i < n; i++) {
    const a = entre(s, 0, 6.283)
    const v = entre(s, 20, 110)
    e.brilhos.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: entre(s, 0.25, 0.6), cor: cor < 0 ? i % 4 : cor })
  }
}

function encerrarEm(e: Estado, segundos: number, venceu: boolean) {
  e.contagem = segundos
  e.venceu = venceu
}

export function ferir(e: Estado, s: Sorteio, alvo: Alvo, dano: number) {
  if (alvo.parte) {
    const p = alvo.parte
    const c = e.chefe
    if (!c || p.vida <= 0) return
    p.vida -= dano
    c.pisca = 0.08
    explodir(e, s, alvo, 3)
    if (p.vida > 0) return
    explodir(e, s, alvo, 40)
    e.tremor = 0.4
    if (p.nucleo) {
      pontuar(e, 1000)
      e.balas = []
      e.inimigos = []
      encerrarEm(e, 2, true)
    } else {
      pontuar(e, 300)
      if (!c.partes.some((q) => !q.nucleo && q.vida > 0)) avisar(e, 'NÚCLEO ABERTO')
    }
    return
  }
  const i = alvo.inimigo
  const onde = e.inimigos.indexOf(i)
  if (onde < 0) return
  i.vida -= dano
  i.pisca = 0.08
  if (i.vida > 0) return
  e.inimigos.splice(onde, 1)
  e.seguidos++
  pontuar(e, (i.tipo === 'zigue' ? 30 : 10) * multiplicador(e))
  explodir(e, s, alvo, 18)
  if (s() < 0.12) e.itens.push({ tipo: (['escudo', 'duplo', 'missil'] as const)[Math.floor(entre(s, 0, 3))] ?? 'escudo', z: i.z, fx: i.fx, fy: i.fy })
}

export const multiplicador = (e: Estado) => Math.min(5, 1 + Math.floor(e.seguidos / 5))

export function levar(e: Estado, s: Sorteio, dano: number) {
  if (e.nave.giro > 0 || e.contagem > 0) return
  e.escudo -= dano
  e.seguidos = 0
  e.tremor = 0.3
  explodir(e, s, e.nave, 8, 3)
  if (e.escudo <= 0) {
    e.escudo = 0
    explodir(e, s, e.nave, 60)
    encerrarEm(e, 1.4, false)
  }
}

function atirar(e: Estado) {
  const n = e.nave
  if (n.recarga > 0) return
  n.recarga = 0.16
  const t = e.trava
  const m = t ?? mira(e)
  const canhoes = e.duplo > 0 ? [-56, -30, 30, 56] : [-56, 56]
  canhoes.forEach((c, i) => {
    // no tiro duplo, dois dos quatro raios causam dano
    const acerta = e.duplo > 0 ? i === 1 || i === 2 : i === 0
    e.raios.push({ x0: n.x + c, y0: n.y + 2, x1: m.x + c * 0.05, y1: m.y, t: 0, alvo: acerta ? t : null })
  })
}

export function lancarMissil(e: Estado) {
  if (e.contagem > 0 || e.misseis <= 0) return
  if (!e.trava) {
    avisar(e, 'SEM ALVO', 0.8)
    return
  }
  e.misseis--
  e.foguetes.push({ x: e.nave.x, y: e.nave.y - 10, alvo: e.trava, t: 0 })
}

/** Giro: desvia de tudo por um instante e depois precisa recarregar. */
export function girar(e: Estado) {
  if (e.nave.giro <= -0.6) e.nave.giro = 0.55
}

const NOME_DO_ITEM: Record<TipoDeItem, string> = { escudo: '+ESCUDO', duplo: 'TIRO DUPLO', missil: '+2 MÍSSEIS' }

export function passo(e: Estado, entrada: Entrada, dt: number, sorteio: Sorteio) {
  if (e.fim) return
  const n = e.nave
  const N = NIVEIS_DA_NAVE[e.nivel]
  e.t += dt
  e.tAviso -= dt
  e.tremor -= dt
  e.duplo -= dt
  n.recarga -= dt
  n.giro -= dt
  for (const b of e.brilhos) {
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.t -= dt
  }
  e.brilhos = e.brilhos.filter((b) => b.t > 0)
  if (e.contagem > 0) {
    e.contagem -= dt
    if (e.contagem <= 0) e.fim = true
    return
  }

  const dx = (entrada.direita ? 1 : 0) - (entrada.esquerda ? 1 : 0)
  const dy = (entrada.baixo ? 1 : 0) - (entrada.cima ? 1 : 0)
  const antes = n.x
  n.x = limitar(n.x + dx * 190 * dt + entrada.dx, 60, 420)
  n.y = limitar(n.y + dy * 150 * dt + entrada.dy, 110, 232)
  entrada.dx = 0
  entrada.dy = 0
  n.inc += (limitar((n.x - antes) / dt / 70, -2, 2) - n.inc) * 0.2

  const m = mira(e)
  let melhor: Alvo | null = null
  let distancia = Infinity
  for (const a of alvos(e)) {
    const d = Math.hypot(a.x - m.x, a.y - m.y) - a.r
    if (d < 30 && d < distancia) {
      distancia = d
      melhor = a
    }
  }
  e.trava = melhor
  if (entrada.tiro || (entrada.toque && melhor)) atirar(e)

  if (!e.chefe && !e.portais) ondas(e, dt, sorteio)
  const portais = e.portais
  if (portais) {
    portais.z -= dt
    if (portais.z <= 1) {
      // esquerda da tela é o portal Verdadeiro
      if (n.x < 240 === portais.certo) {
        e.escudo = Math.min(N.escudo, e.escudo + 4)
        pontuar(e, 100)
        avisar(e, 'CERTO! +ESCUDO')
      } else avisar(e, `ERA ${portais.certo ? 'VERDADEIRO' : 'FALSO'}`)
      const resposta = e.aviso
      e.portais = null
      e.balas = []
      e.onda++
      chamarOnda(e, sorteio)
      avisar(e, resposta)
    }
  }

  for (const i of [...e.inimigos]) {
    i.idade += dt
    i.pisca -= dt
    if (i.tipo === 'zigue') {
      i.z = i.idade < 9 ? Math.max(2, i.z - dt * 2.2 * N.vel) : i.z - dt * 1.2
      i.fx = i.base + Math.sin(i.idade * 1.8 + i.fase) * 130
      i.recarga -= dt
      if (i.recarga <= 0 && i.z < 3.5) {
        i.recarga = 2.4 * N.tiro
        atirarDoInimigo(e, i, { x: n.x, y: n.y })
      }
    } else i.z -= dt * 1.5 * N.vel * (i.z > 3 ? 1.4 : 1)
    if (i.z <= 1.05) {
      const p = projetar(i)
      if (Math.hypot(p.x - n.x, (p.y - n.y) * 1.4) < 46) {
        levar(e, sorteio, 2)
        explodir(e, sorteio, p, 16)
      } else e.seguidos = 0
      e.inimigos.splice(e.inimigos.indexOf(i), 1)
    }
  }

  chefe(e, dt, sorteio)

  e.balas = e.balas.filter((b) => {
    if (b.espera > 0) {
      b.espera -= dt
      return true
    }
    b.z -= dt * 1.6 * N.vel
    const k = limitar((b.z0 - b.z) / (b.z0 - 1), 0, 1.2)
    b.x = b.de.x + (b.para.x - b.de.x) * k * k
    b.y = b.de.y + (b.para.y - b.de.y) * k * k
    if (b.z > 1) return true
    if (Math.hypot(b.x - n.x, (b.y - n.y) * 1.5) < 30) levar(e, sorteio, 1)
    return false
  })

  for (const r of e.raios) {
    r.t += dt / 0.11
    if (r.t >= 1 && r.alvo) {
      ferir(e, sorteio, r.alvo, 1)
      r.alvo = null
    }
  }
  e.raios = e.raios.filter((r) => r.t < 1)

  for (const f of e.foguetes) {
    f.t += dt / 0.45
    const a = f.alvo
    if (a.inimigo && e.inimigos.includes(a.inimigo)) Object.assign(a, projetar(a.inimigo))
    const k = Math.min(1, dt / Math.max(0.02, (1 - f.t) * 0.45))
    f.x += (a.x - f.x) * k
    f.y += (a.y - f.y) * k
    e.brilhos.push({ x: f.x, y: f.y, vx: entre(sorteio, -8, 8), vy: entre(sorteio, 10, 30), t: 0.2, cor: 0 })
    if (f.t >= 1) {
      explodir(e, sorteio, a, 24)
      ferir(e, sorteio, a, 6)
    }
  }
  e.foguetes = e.foguetes.filter((f) => f.t < 1)

  e.itens = e.itens.filter((i) => {
    i.z -= dt * 0.9
    if (i.z > 1.1) return true
    const p = projetar(i)
    if (Math.hypot(p.x - n.x, p.y - n.y) < 60) {
      if (i.tipo === 'escudo') e.escudo = Math.min(N.escudo, e.escudo + 3)
      if (i.tipo === 'duplo') e.duplo = 10
      if (i.tipo === 'missil') e.misseis = Math.min(5, e.misseis + 2)
      avisar(e, NOME_DO_ITEM[i.tipo], 1.2)
    }
    return false
  })
}

function atirarDoInimigo(e: Estado, de: NoEspaco, para: Ponto, espera = 0) {
  const o = projetar(de)
  e.balas.push({ x: o.x, y: o.y, z: de.z, z0: de.z, de: o, para, espera })
}

function ondas(e: Estado, dt: number, s: Sorteio) {
  e.proximo -= dt
  if (e.fila.length && e.proximo <= 0) {
    const tipo = e.fila.shift()
    if (!tipo) return
    criarInimigo(e, s, tipo)
    if (tipo === 'drone' && e.fila[0] === 'drone' && s() < 0.5) {
      e.fila.shift()
      criarInimigo(e, s, 'drone', entre(s, -60, 60))
    }
    e.proximo = entre(s, 0.8, 1.3) / NIVEIS_DA_NAVE[e.nivel].vel
  }
  if (e.fila.length || e.inimigos.length) return
  if (e.onda + 1 < ONDAS.length) {
    const [texto, certo] = PERGUNTAS[Math.floor(entre(s, 0, PERGUNTAS.length))] ?? ['1 == 1', true]
    e.portais = { z: 6, texto, certo }
    avisar(e, 'VERDADEIRO OU FALSO?', 2.5)
  } else {
    e.onda = ONDAS.length
    criarChefe(e)
  }
}

function chefe(e: Estado, dt: number, s: Sorteio) {
  const c = e.chefe
  if (!c || e.contagem > 0) return
  c.pisca -= dt
  c.z = Math.max(1.6, c.z - dt * 1.6)
  c.fx = 240 + Math.sin(e.t * 0.6) * 130
  c.fy = 116 + Math.sin(e.t * 0.9) * 22
  c.recarga -= dt
  if (c.z >= 2.2 || c.recarga > 0) return
  const { x, y } = e.nave
  if (c.ataque === 0) for (let i = 0; i < 3; i++) atirarDoInimigo(e, c, { x, y }, i * 0.35)
  if (c.ataque === 1) for (let i = -2; i <= 2; i++) atirarDoInimigo(e, c, { x: x + i * 75, y })
  if (c.ataque === 2) for (let i = -1; i <= 1; i++) criarInimigo(e, s, 'drone', i * 90)
  c.ataque = (c.ataque + 1) % 3
  c.recarga = 2.3 * NIVEIS_DA_NAVE[e.nivel].tiro
}

export function resumoDaNave(e: Estado): string {
  if (e.venceu) return 'Fase 1 vencida: você quebrou o laço da Nave Loop.'
  return e.chefe ? 'Sua nave foi abatida pela Nave Loop.' : `Sua nave foi abatida na onda ${e.onda + 1} de ${ONDAS.length}.`
}
