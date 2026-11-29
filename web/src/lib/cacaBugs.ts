import type { NivelDoJogo, Sorteio } from './jogos'

// Caça-bugs: jogo de tiro com rolagem lateral. Cada monstro carrega uma linha
// de código; só os que têm erro devem levar tiro. A regra do jogo é pura
// (sem tela), para poder ser testada.

export const LARGURA = 320
export const ALTURA = 180
export const CHAO = 164
export const JOGADOR = { largura: 10, altura: 17 }

/** [linha certa, linha com erro] */
export const LINHAS_DE_CODIGO: ReadonlyArray<readonly [string, string]> = [
  ['x = 5', 'x = = 5'],
  ['print("oi")', 'prit("oi")'],
  ['if x > 3:', 'if x > 3'],
  ['for i in range(3):', 'for i in range(3)'],
  ['nome = "Ana"', 'nome = "Ana'],
  ['while n < 5:', 'while n < 5;'],
  ['def soma(a, b):', 'def soma(a, b)'],
  ['lista = [1, 2]', 'lista = [1, 2'],
  ['return x * 2', 'retrun x * 2'],
  ['total = 0', 'total == 0 ='],
  ['print(n)', 'print(n'],
  ['else:', 'els:'],
  ['x = int(y)', 'x = int(y'],
  ['import math', 'imort math'],
]

export interface ConfigDoNivel {
  /** Monstros antes do chefão. */
  monstros: number
  vidaDoChefe: number
  /** Multiplica a velocidade dos monstros. */
  velocidade: number
  vidas: number
}

export const CONFIG: Record<NivelDoJogo, ConfigDoNivel> = {
  facil: { monstros: 8, vidaDoChefe: 8, velocidade: 1, vidas: 3 },
  medio: { monstros: 12, vidaDoChefe: 12, velocidade: 1.25, vidas: 3 },
  dificil: { monstros: 16, vidaDoChefe: 16, velocidade: 1.5, vidas: 3 },
}

export interface Monstro {
  id: number
  x: number
  /** Altura dos pés. */
  y: number
  vx: number
  texto: string
  bug: boolean
  /** Figura de monstro (18 a 35). */
  figura: number
}

export interface Tiro {
  origem: number
  x: number
  y: number
  vx: number
}

export interface Chefe {
  x: number
  y: number
  vida: number
  vidaMax: number
  figura: number
}

export interface Estado {
  tempo: number
  x: number
  y: number
  vx: number
  vy: number
  direcao: 1 | -1
  vidas: number
  invencivelAte: number
  recarga: number
  tiros: Tiro[]
  monstros: Monstro[]
  chefe: Chefe | null
  aparecidos: number
  proximoMonstro: number
  proximoDoChefe: number
  proximoId: number
  derrotados: number
  tirosErrados: number
  pontos: number
  fim: null | 'ganhou' | 'perdeu'
  /** Último aviso para a tela (“Era código certo!”). */
  aviso: string
}

export interface Entrada {
  esquerda: boolean
  direita: boolean
  pulo: boolean
  tiro: boolean
}

export const SEM_ENTRADA: Entrada = { esquerda: false, direita: false, pulo: false, tiro: false }

export function novoEstado(nivel: NivelDoJogo): Estado {
  return {
    tempo: 0,
    x: 40,
    y: CHAO,
    vx: 0,
    vy: 0,
    direcao: 1,
    vidas: CONFIG[nivel].vidas,
    invencivelAte: 0,
    recarga: 0,
    tiros: [],
    monstros: [],
    chefe: null,
    aparecidos: 0,
    proximoMonstro: 1,
    proximoDoChefe: 0,
    proximoId: 1,
    derrotados: 0,
    tirosErrados: 0,
    pontos: 0,
    fim: null,
    aviso: '',
  }
}

const VELOCIDADE = 80
const PULO = -230
const GRAVIDADE = 640
const VEL_TIRO = 240
const RECARGA = 0.25
/** Até onde o tiro vai, em pixels da tela. */
const ALCANCE = 170
const TAMANHO_MONSTRO = 26
const TAMANHO_CHEFE = 64

function sortear<T>(lista: readonly T[], sorteio: Sorteio): T {
  return lista[Math.min(lista.length - 1, Math.floor(sorteio() * lista.length))] as T
}

function criarMonstro(e: Estado, nivel: NivelDoJogo, sorteio: Sorteio, forcarBug: boolean, x: number): Monstro {
  const [certa, erro] = sortear(LINHAS_DE_CODIGO, sorteio)
  const bug = forcarBug || sorteio() < 0.55
  return {
    id: e.proximoId++,
    x,
    y: CHAO,
    vx: -(22 + sorteio() * 14) * CONFIG[nivel].velocidade,
    texto: bug ? erro : certa,
    bug,
    figura: 18 + Math.floor(sorteio() * 18),
  }
}

function tocou(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
  // x é o centro; y é a altura dos pés.
  return Math.abs(ax - bx) < (aw + bw) / 2 && ay > by - bh && ay - ah < by
}

function perderVida(e: Estado, motivo: string) {
  if (e.tempo < e.invencivelAte) return
  e.vidas -= 1
  e.invencivelAte = e.tempo + 1.5
  e.aviso = motivo
  if (e.vidas <= 0) e.fim = 'perdeu'
}

/** Avança o jogo `dt` segundos. Muda o estado e o devolve. */
export function passo(e: Estado, ent: Entrada, dt: number, nivel: NivelDoJogo, sorteio: Sorteio): Estado {
  if (e.fim) return e
  const cfg = CONFIG[nivel]
  e.tempo += dt

  // jogador
  e.vx = (ent.direita ? 1 : 0) - (ent.esquerda ? 1 : 0)
  if (e.vx !== 0) e.direcao = e.vx > 0 ? 1 : -1
  e.x = Math.max(8, Math.min(LARGURA / 2, e.x + e.vx * VELOCIDADE * dt))
  if (ent.pulo && e.y >= CHAO) e.vy = PULO
  e.vy += GRAVIDADE * dt
  e.y = Math.min(CHAO, e.y + e.vy * dt)
  if (e.y >= CHAO) e.vy = 0
  e.recarga = Math.max(0, e.recarga - dt)
  if (ent.tiro && e.recarga === 0) {
    e.recarga = RECARGA
    e.tiros.push({ origem: e.x, x: e.x + e.direcao * 8, y: e.y - 9, vx: VEL_TIRO * e.direcao })
  }

  // monstros chegam
  if (e.aparecidos < cfg.monstros && e.tempo >= e.proximoMonstro) {
    e.monstros.push(criarMonstro(e, nivel, sorteio, e.aparecidos === 0, LARGURA + 12))
    e.aparecidos += 1
    e.proximoMonstro = e.tempo + (1.6 + sorteio() * 0.8) / cfg.velocidade
  }
  // chefão entra quando acabaram os monstros
  if (!e.chefe && e.aparecidos >= cfg.monstros && e.monstros.length === 0) {
    e.chefe = { x: LARGURA - 40, y: CHAO, vida: cfg.vidaDoChefe, vidaMax: cfg.vidaDoChefe, figura: 18 + Math.floor(sorteio() * 18) }
    e.proximoDoChefe = e.tempo + 2
    e.aviso = 'Chefão!'
  }
  if (e.chefe && e.tempo >= e.proximoDoChefe) {
    e.monstros.push(criarMonstro(e, nivel, sorteio, true, e.chefe.x - 30))
    e.proximoDoChefe = e.tempo + 2.4 / cfg.velocidade
  }

  for (const m of e.monstros) m.x += m.vx * dt
  for (const t of e.tiros) t.x += t.vx * dt
  e.tiros = e.tiros.filter((t) => t.x > -4 && t.x < LARGURA + 4 && Math.abs(t.x - t.origem) < ALCANCE)

  // tiros
  const acertados = new Set<number>()
  e.tiros = e.tiros.filter((t) => {
    if (e.chefe && tocou(t.x, t.y + 1, 2, 2, e.chefe.x, e.chefe.y, TAMANHO_CHEFE * 0.8, TAMANHO_CHEFE)) {
      e.chefe.vida -= 1
      e.pontos += 20
      return false
    }
    for (const m of e.monstros) {
      if (acertados.has(m.id) || !tocou(t.x, t.y + 1, 2, 2, m.x, m.y, TAMANHO_MONSTRO, TAMANHO_MONSTRO)) continue
      acertados.add(m.id)
      if (m.bug) {
        e.derrotados += 1
        e.pontos += 100
        e.aviso = 'Achou um bug!'
      } else {
        e.tirosErrados += 1
        perderVida(e, 'Esse código estava certo!')
      }
      return false
    }
    return true
  })
  e.monstros = e.monstros.filter((m) => !acertados.has(m.id))

  // contato com o jogador (só o monstro com bug machuca)
  for (const m of e.monstros) {
    if (m.bug && tocou(e.x, e.y, JOGADOR.largura, JOGADOR.altura, m.x, m.y, TAMANHO_MONSTRO - 4, TAMANHO_MONSTRO - 4)) {
      acertados.add(m.id)
      perderVida(e, 'O bug te pegou!')
    }
  }
  e.monstros = e.monstros.filter((m) => !acertados.has(m.id) && m.x > -TAMANHO_MONSTRO)

  // chefão balança de um lado ao outro
  if (e.chefe) {
    e.chefe.x = LARGURA - 44 + Math.sin(e.tempo * 1.2) * 14
    if (e.chefe.vida <= 0 && !e.fim) {
      e.pontos += 500 + Math.max(0, e.vidas) * 200
      e.chefe = null
      e.monstros = []
      e.fim = 'ganhou'
      e.aviso = 'Chefão derrotado!'
    }
  }
  return e
}

export function resumoDoCacaBugs(e: Estado): string {
  const fim = e.fim === 'ganhou' ? 'Chefão derrotado' : 'Fim de jogo'
  return `${fim}: ${e.derrotados} bugs achados, ${e.tirosErrados} ${e.tirosErrados === 1 ? 'tiro errado' : 'tiros errados'}`
}
