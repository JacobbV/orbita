import type { NivelDoJogo, Sorteio } from './jogos'

// Castelo do Código: jogo de ação e exploração com rolagem lateral, no estilo dos
// castelos de antigamente. O herói anda, pula e golpeia; cada sala tem monstros e uma
// porta que só abre quando a sala é limpa; no fim espera o Guardião do Loop.
// A regra do jogo é pura (sem tela), para poder ser testada.

export const LARGURA = 400
export const ALTURA = 225
export const CHAO = 190
export const SALAS = 5
export const MUNDO = LARGURA * SALAS
export const HEROI = { largura: 18, altura: 44 }

export type TipoDeInimigo = 'morcego' | 'esqueleto' | 'fantasma' | 'armadura' | 'guardiao'

interface Molde {
  vida: number
  largura: number
  altura: number
  velocidade: number
  pontos: number
  voa: boolean
}

export const MOLDES: Record<TipoDeInimigo, Molde> = {
  morcego: { vida: 1, largura: 28, altura: 20, velocidade: 46, pontos: 100, voa: true },
  esqueleto: { vida: 2, largura: 20, altura: 46, velocidade: 30, pontos: 150, voa: false },
  fantasma: { vida: 1, largura: 24, altura: 30, velocidade: 24, pontos: 120, voa: true },
  armadura: { vida: 4, largura: 24, altura: 52, velocidade: 18, pontos: 250, voa: false },
  guardiao: { vida: 1, largura: 70, altura: 100, velocidade: 22, pontos: 1000, voa: false },
}

/** Monstros de cada sala: [tipo, distância desde o começo da sala]. A última sala é do chefe. */
export const MONSTROS_DAS_SALAS: ReadonlyArray<ReadonlyArray<readonly [TipoDeInimigo, number]>> = [
  [['esqueleto', 260], ['morcego', 340]],
  [['esqueleto', 180], ['morcego', 260], ['fantasma', 340]],
  [['armadura', 200], ['morcego', 260], ['esqueleto', 320], ['fantasma', 360]],
  [['armadura', 160], ['fantasma', 220], ['esqueleto', 280], ['morcego', 330], ['armadura', 370]],
  [['guardiao', 290]],
]

export interface ConfigDoNivel {
  velocidade: number
  vidaDoChefe: number
  vidas: number
}

export const CONFIG: Record<NivelDoJogo, ConfigDoNivel> = {
  facil: { velocidade: 1, vidaDoChefe: 12, vidas: 4 },
  medio: { velocidade: 1.25, vidaDoChefe: 18, vidas: 3 },
  dificil: { velocidade: 1.5, vidaDoChefe: 26, vidas: 3 },
}

export interface Inimigo {
  id: number
  tipo: TipoDeInimigo
  x: number
  /** Altura dos pés. */
  y: number
  vida: number
  vidaMax: number
  sala: number
  /** Já viu o herói e saiu atrás dele. */
  acordou: boolean
  /** Quanto falta para o próximo avanço do chefe. */
  carga: number
  dir: 1 | -1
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
  /** Quanto falta do golpe em andamento (0 = sem golpe). */
  golpe: number
  /** Quem já levou o golpe em andamento. */
  atingidos: number[]
  inimigos: Inimigo[]
  /** Portas entre as salas (uma a menos que as salas): true quando aberta. */
  portas: boolean[]
  /** Corações ainda no chão (posição x no mundo). */
  coracoes: number[]
  proximoId: number
  derrotados: number
  pontos: number
  fim: null | 'ganhou' | 'perdeu'
  aviso: string
}

export interface Entrada {
  esquerda: boolean
  direita: boolean
  pulo: boolean
  ataque: boolean
}

export const SEM_ENTRADA: Entrada = { esquerda: false, direita: false, pulo: false, ataque: false }

export function novoEstado(nivel: NivelDoJogo): Estado {
  const inimigos: Inimigo[] = []
  let id = 1
  MONSTROS_DAS_SALAS.forEach((sala, s) => {
    for (const [tipo, dx] of sala) {
      const molde = MOLDES[tipo]
      const vida = tipo === 'guardiao' ? CONFIG[nivel].vidaDoChefe : molde.vida
      const y = molde.voa ? CHAO - 60 : CHAO
      inimigos.push({ id: id++, tipo, x: s * LARGURA + dx, y, vida, vidaMax: vida, sala: s, acordou: false, carga: 3, dir: -1 })
    }
  })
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
    golpe: 0,
    atingidos: [],
    inimigos,
    portas: Array.from({ length: SALAS - 1 }, () => false),
    coracoes: [LARGURA * 1 + 330, LARGURA * 2 + 330, LARGURA * 3 + 330],
    proximoId: id,
    derrotados: 0,
    pontos: 0,
    fim: null,
    aviso: '',
  }
}

const VELOCIDADE = 85
const PULO = -270
const GRAVIDADE = 720
const RECARGA = 0.3
const DURACAO_DO_GOLPE = 0.2
const ALCANCE_DO_GOLPE = 48
/** A que distância o monstro percebe o herói. */
const VISAO = 240

export function salaDoHeroi(e: Estado): number {
  return Math.min(SALAS - 1, Math.floor(e.x / LARGURA))
}

/** A câmera segue o herói e para nas pontas da fase. */
export function alvoDaCamera(e: Estado): number {
  return Math.max(0, Math.min(MUNDO - LARGURA, e.x - LARGURA / 2))
}

function tocou(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
  // x é o centro; y é a altura dos pés.
  return Math.abs(ax - bx) < (aw + bw) / 2 && ay > by - bh && ay - ah < by
}

function perderVida(e: Estado, motivo: string) {
  if (e.tempo < e.invencivelAte) return
  e.vidas -= 1
  e.invencivelAte = e.tempo + 2
  e.aviso = motivo
  if (e.vidas <= 0) e.fim = 'perdeu'
}

/** Avança o jogo `dt` segundos. Muda o estado e o devolve. */
export function passo(e: Estado, ent: Entrada, dt: number, nivel: NivelDoJogo, _sorteio: Sorteio): Estado {
  if (e.fim) return e
  const cfg = CONFIG[nivel]
  e.tempo += dt

  // herói: as portas fechadas barram o caminho
  e.vx = (ent.direita ? 1 : 0) - (ent.esquerda ? 1 : 0)
  if (e.vx !== 0) e.direcao = e.vx > 0 ? 1 : -1
  const sala = salaDoHeroi(e)
  const maximo = sala < SALAS - 1 && !e.portas[sala] ? (sala + 1) * LARGURA - 14 : MUNDO - 14
  const minimo = sala > 0 ? sala * LARGURA + 14 : 14
  e.x = Math.max(minimo, Math.min(maximo, e.x + e.vx * VELOCIDADE * dt))
  if (ent.pulo && e.y >= CHAO) e.vy = PULO
  e.vy += GRAVIDADE * dt
  e.y = Math.min(CHAO, e.y + e.vy * dt)
  if (e.y >= CHAO) e.vy = 0

  // golpe
  e.recarga = Math.max(0, e.recarga - dt)
  e.golpe = Math.max(0, e.golpe - dt)
  if (e.golpe === 0) e.atingidos = []
  if (ent.ataque && e.recarga === 0) {
    e.recarga = RECARGA
    e.golpe = DURACAO_DO_GOLPE
    e.atingidos = []
  }
  if (e.golpe > 0) {
    const cx = e.x + e.direcao * (ALCANCE_DO_GOLPE / 2 + 4)
    for (const m of e.inimigos) {
      if (e.atingidos.includes(m.id)) continue
      const molde = MOLDES[m.tipo]
      if (!tocou(cx, e.y, ALCANCE_DO_GOLPE, 40, m.x, m.y, molde.largura, molde.altura)) continue
      e.atingidos.push(m.id)
      m.vida -= 1
      m.acordou = true
      if (m.tipo !== 'guardiao') m.x += e.direcao * 18
      if (m.vida <= 0) {
        e.derrotados += 1
        e.pontos += molde.pontos + (m.tipo === 'guardiao' ? Math.max(0, e.vidas) * 200 : 0)
        e.aviso = m.tipo === 'guardiao' ? 'Guardião derrotado!' : 'Monstro derrotado!'
        if (m.tipo === 'guardiao') e.fim = 'ganhou'
      } else {
        e.pontos += 10
      }
    }
    e.inimigos = e.inimigos.filter((m) => m.vida > 0)
  }

  // monstros
  for (const m of e.inimigos) {
    const molde = MOLDES[m.tipo]
    const dx = e.x - m.x
    if (!m.acordou && Math.abs(dx) < VISAO && m.sala === salaDoHeroi(e)) m.acordou = true
    if (!m.acordou) continue
    m.dir = dx >= 0 ? 1 : -1
    let v = molde.velocidade * cfg.velocidade
    if (m.tipo === 'guardiao') {
      m.carga -= dt
      if (m.carga < 0.7 && m.carga > 0) v *= 4.5
      if (m.carga <= 0) m.carga = 3.2 / cfg.velocidade
    }
    m.x += Math.sign(dx) * Math.min(Math.abs(dx), v * dt)
    const limiteEsq = m.sala * LARGURA + 20
    const limiteDir = (m.sala + 1) * LARGURA - 20
    m.x = Math.max(limiteEsq, Math.min(limiteDir, m.x))
    if (m.tipo === 'morcego') m.y = CHAO - 62 + Math.sin(e.tempo * 3 + m.id) * 28
    if (m.tipo === 'fantasma') {
      const alvoY = e.y - 12
      m.y += (alvoY - m.y) * Math.min(1, dt * 1.2)
      m.y += Math.sin(e.tempo * 2 + m.id) * 6 * dt
    }
    if (tocou(e.x, e.y, HEROI.largura, HEROI.altura, m.x, m.y, molde.largura - 8, molde.altura - 6)) {
      perderVida(e, m.tipo === 'guardiao' ? 'O Guardião te acertou!' : 'Um monstro te pegou!')
    }
  }

  // corações no chão devolvem uma vida
  e.coracoes = e.coracoes.filter((cx) => {
    if (Math.abs(cx - e.x) > 14 || e.vidas >= cfg.vidas || e.y < CHAO - 20) return true
    e.vidas += 1
    e.aviso = 'Ganhou uma vida!'
    return false
  })

  // portas abrem quando a sala é limpa
  for (let s = 0; s < SALAS - 1; s++) {
    if (!e.portas[s] && !e.inimigos.some((m) => m.sala === s)) {
      e.portas[s] = true
      e.aviso = 'A porta abriu!'
    }
  }
  return e
}

export function resumoDoCastelo(e: Estado): string {
  const fim = e.fim === 'ganhou' ? 'Guardião derrotado' : 'Fim de jogo'
  return `${fim}: ${e.derrotados} ${e.derrotados === 1 ? 'monstro derrotado' : 'monstros derrotados'}`
}
