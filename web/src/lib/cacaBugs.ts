import type { NivelDoJogo, Sorteio } from './jogos'

// Caça-bugs: jogo de tiro com rolagem lateral. Cada monstro carrega uma linha
// de código; só os que têm erro devem levar tiro. A regra do jogo é pura
// (sem tela), para poder ser testada.

export const LARGURA = 320
export const ALTURA = 180
export const CHAO = 164
/** A fase tem 8 telas: 7 de caminhada e a última é a sala do chefão. */
export const TELAS = 8
export const MUNDO = LARGURA * TELAS
/** X da porta da sala do chefão. */
export const PORTA = MUNDO - LARGURA
export const ZONAS = 7
const PESO_DAS_ZONAS = [1, 1, 2, 2, 2, 3, 3]

// -----------------------------------------------------------------------------
// Cenário jogável: as plataformas e escadas do fundo (public/sprites/cacabugs/fase.png).
// O fundo repete um trecho de 262 px, espelhando um sim, um não; estas medidas vêm desse
// trecho (x a partir do começo dele, y em pixels da tela de 180).
// -----------------------------------------------------------------------------
const INICIO_DO_TRECHO = 31
const LARGURA_DO_TRECHO = 262
const PAREDE_DIREITA = 27

/** [x inicial, x final, y da superfície] dentro do trecho. */
const PLATAFORMAS_DO_TRECHO: ReadonlyArray<readonly [number, number, number]> = [
  [17, 105, 57],
  [169, 241, 33],
  [129, 217, 89],
  [17, 108, 121],
]
/** [x inicial, x final, y de cima, y de baixo] dentro do trecho. */
const ESCADAS_DO_TRECHO: ReadonlyArray<readonly [number, number, number, number]> = [
  [16, 29, 57, 121],
  [110, 122, 89, CHAO],
  [221, 235, 33, 89],
]

export interface Plataforma {
  x0: number
  x1: number
  y: number
}
export interface Escada {
  x0: number
  x1: number
  /** Onde a escada termina em cima e embaixo (altura dos pés). */
  cima: number
  baixo: number
}

function montarCenario() {
  const plataformas: Plataforma[] = []
  const escadas: Escada[] = []
  const trechos: Array<{ inicio: number; largura: number; espelhado: boolean }> = []
  let x = INICIO_DO_TRECHO
  for (let k = 0; x < MUNDO - PAREDE_DIREITA; k++) {
    const largura = Math.min(LARGURA_DO_TRECHO, MUNDO - PAREDE_DIREITA - x)
    trechos.push({ inicio: x, largura, espelhado: k % 2 === 1 })
    x += LARGURA_DO_TRECHO
  }
  // converte um intervalo do trecho (de a até b) para o mundo, espelhando quando preciso
  const mundo = (t: (typeof trechos)[number], a: number, b: number): [number, number] | null => {
    const xa = t.espelhado ? LARGURA_DO_TRECHO - b : a
    const xb = t.espelhado ? LARGURA_DO_TRECHO - a : b
    if (xb > t.largura) return null
    return [t.inicio + xa, t.inicio + xb]
  }
  for (const t of trechos) {
    for (const [a, b, y] of PLATAFORMAS_DO_TRECHO) {
      const m = mundo(t, a, b)
      if (m) plataformas.push({ x0: m[0], x1: m[1], y })
    }
    for (const [a, b, cima, baixo] of ESCADAS_DO_TRECHO) {
      const m = mundo(t, a, b)
      if (m) escadas.push({ x0: m[0], x1: m[1], cima, baixo })
    }
  }
  return { plataformas, escadas, trechos, mundo }
}

const CENARIO = montarCenario()
export const PLATAFORMAS: readonly Plataforma[] = CENARIO.plataformas
export const ESCADAS: readonly Escada[] = CENARIO.escadas
/**
 * Onde o herói pode pisar: as plataformas e também a ponta de cada escada (degrau de cima e,
 * quando a escada não chega ao chão, o de baixo). Algumas escadas terminam a poucos pixels da
 * borda da plataforma; sem esse degrau, quem saía da escada caía no vão.
 */
export const PISOS: readonly Plataforma[] = [
  ...PLATAFORMAS,
  ...ESCADAS.flatMap((l) => {
    const pontas = [{ x0: l.x0, x1: l.x1, y: l.cima }]
    if (l.baixo < CHAO) pontas.push({ x0: l.x0, x1: l.x1, y: l.baixo })
    return pontas
  }),
]

export interface ItemDoChao {
  tipo: 'coracao' | 'estrela'
  x: number
  y: number
}

/** Recompensas em cima das plataformas: estrelas valem pontos e os corações devolvem vidas. */
function montarItens(): ItemDoChao[] {
  const itens: ItemDoChao[] = []
  CENARIO.trechos.forEach((t, k) => {
    if (t.inicio + t.largura > PORTA - 40 || k === 0) return
    const meio = (a: number, b: number) => {
      const m = CENARIO.mundo(t, a, b)
      return m ? (m[0] + m[1]) / 2 : null
    }
    // a plataforma mais alta guarda o coração (em dois trechos) ou uma estrela
    const alta = meio(169, 241)
    if (alta !== null) itens.push({ tipo: k === 2 || k === 5 ? 'coracao' : 'estrela', x: alta, y: 33 })
    const media = meio(129, 217)
    if (media !== null) itens.push({ tipo: 'estrela', x: media, y: 89 })
    const baixa = meio(17, 108)
    if (baixa !== null && k % 2 === 1) itens.push({ tipo: 'estrela', x: baixa, y: 121 })
  })
  return itens
}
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
  /** Monstros espalhados pelas 7 zonas antes do chefão. */
  monstros: number
  vidaDoChefe: number
  /** Multiplica a velocidade dos monstros. */
  velocidade: number
  vidas: number
}

export const CONFIG: Record<NivelDoJogo, ConfigDoNivel> = {
  facil: { monstros: 18, vidaDoChefe: 8, velocidade: 1, vidas: 3 },
  medio: { monstros: 26, vidaDoChefe: 12, velocidade: 1.25, vidas: 3 },
  dificil: { monstros: 36, vidaDoChefe: 16, velocidade: 1.5, vidas: 3 },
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
  /** Quantos monstros já saíram em cada zona. */
  zonas: number[]
  /** A porta da sala do chefão abre quando se acham bugs suficientes. */
  portaAberta: boolean
  /** Já entrou na sala do chefão: a porta fecha atrás e a câmera trava. */
  naSala: boolean
  /** Estrelas e corações que ainda estão nas plataformas. */
  itens: ItemDoChao[]
  /** Subindo ou descendo uma escada. */
  escalando: boolean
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
  /** Desce a escada. */
  baixo: boolean
  tiro: boolean
}

export const SEM_ENTRADA: Entrada = { esquerda: false, direita: false, pulo: false, baixo: false, tiro: false }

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
    zonas: Array.from({ length: ZONAS }, () => 0),
    portaAberta: false,
    naSala: false,
    itens: montarItens(),
    escalando: false,
    derrotados: 0,
    tirosErrados: 0,
    pontos: 0,
    fim: null,
    aviso: '',
  }
}

/** Quantos bugs é preciso achar para a porta abrir. */
export function metaDeBugs(nivel: NivelDoJogo): number {
  return Math.ceil(CONFIG[nivel].monstros * 0.25)
}

/** Quantos monstros uma zona solta, com mais monstros nas zonas finais. */
export function cotaDaZona(nivel: NivelDoJogo, zona: number): number {
  const total = CONFIG[nivel].monstros
  const soma = PESO_DAS_ZONAS.reduce((a, b) => a + b, 0)
  const ate = (k: number) => Math.round((total * PESO_DAS_ZONAS.slice(0, k).reduce((a, b) => a + b, 0)) / soma)
  return ate(zona + 1) - ate(zona)
}

/** Em que zona (0 a 6) está o jogador; -1 na sala do chefão. */
export function zonaDoJogador(e: Estado): number {
  return e.x >= PORTA ? -1 : Math.min(ZONAS - 1, Math.floor(e.x / LARGURA))
}

/** Onde a câmera quer ficar: segue o jogador e trava na sala do chefão. */
export function alvoDaCamera(e: Estado): number {
  if (e.naSala) return PORTA
  return Math.max(0, Math.min(MUNDO - LARGURA, e.x - LARGURA / 2))
}

const VELOCIDADE = 80
const VEL_ESCADA = 55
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
  // limites: a porta fechada barra o caminho; dentro da sala a porta fecha atrás
  const minimo = e.naSala ? PORTA + 12 : 8
  const maximo = e.naSala ? MUNDO - 120 : e.portaAberta ? MUNDO - 120 : PORTA - 12
  const escada = ESCADAS.find((l) => e.x >= l.x0 - 2 && e.x <= l.x1 + 2 && e.y >= l.cima - 2 && e.y <= l.baixo + 2)
  const quer = (ent.pulo ? -1 : 0) + (ent.baixo ? 1 : 0)
  // agarra a escada com cima ou baixo; sai dela andando para o lado
  if (!e.escalando && escada && quer !== 0 && (quer < 0 || e.y < escada.baixo - 1)) {
    e.escalando = true
    e.vy = 0
  }
  if (e.escalando && (!escada || (e.vx !== 0 && quer === 0))) e.escalando = false
  if (e.escalando && escada) {
    e.x += ((escada.x0 + escada.x1) / 2 - e.x) * Math.min(1, dt * 12)
    e.y = Math.max(escada.cima, Math.min(escada.baixo, e.y + quer * VEL_ESCADA * dt))
    e.vy = 0
    if (e.y >= escada.baixo && quer > 0) e.escalando = false
  } else {
    e.x = Math.max(minimo, Math.min(maximo, e.x + e.vx * VELOCIDADE * dt))
    const apoiado = e.y >= CHAO || PISOS.some((p) => Math.abs(e.y - p.y) < 0.6 && e.x >= p.x0 - 4 && e.x <= p.x1 + 4)
    if (ent.pulo && apoiado && !escada) e.vy = PULO
    const antes = e.y
    e.vy += GRAVIDADE * dt
    e.y = Math.min(CHAO, e.y + e.vy * dt)
    // as plataformas seguram por cima (dá para atravessar subindo)
    if (e.vy >= 0) {
      for (const p of PISOS) {
        if (e.x >= p.x0 - 4 && e.x <= p.x1 + 4 && antes <= p.y + 0.01 && e.y >= p.y) {
          e.y = p.y
          e.vy = 0
          break
        }
      }
    }
    if (e.y >= CHAO) e.vy = 0
  }
  e.x = Math.max(minimo, Math.min(maximo, e.x))
  e.recarga = Math.max(0, e.recarga - dt)
  if (ent.tiro && e.recarga === 0) {
    e.recarga = RECARGA
    e.tiros.push({ origem: e.x, x: e.x + e.direcao * 8, y: e.y - 9, vx: VEL_TIRO * e.direcao })
  }

  // a porta abre ao achar bugs suficientes (ou se não sobrou nenhum bug para achar)
  if (!e.portaAberta) {
    const tudoSaiu = e.aparecidos >= cfg.monstros
    const semBugs = tudoSaiu && !e.monstros.some((m) => m.bug)
    if (e.derrotados >= metaDeBugs(nivel) || semBugs) {
      e.portaAberta = true
      e.aviso = 'A porta abriu!'
    }
  }
  // monstros saem pela direita da tela, zona por zona (as que ficaram para trás também)
  const zona = zonaDoJogador(e)
  if (zona >= 0 && e.tempo >= e.proximoMonstro) {
    for (let z = 0; z <= zona; z++) {
      if (e.zonas[z]! >= cotaDaZona(nivel, z)) continue
      const primeiro = e.zonas[z] === 0
      const x = alvoDaCamera(e) + LARGURA + 12
      e.monstros.push(criarMonstro(e, nivel, sorteio, primeiro, x))
      e.zonas[z]! += 1
      e.aparecidos += 1
      e.proximoMonstro = e.tempo + (1.6 + sorteio() * 0.8) / cfg.velocidade
      break
    }
  }
  // entrar na sala: o chefão aparece, a porta fecha atrás e a câmera trava
  if (!e.chefe && !e.naSala && e.x >= PORTA + 30) {
    e.naSala = true
    e.monstros = e.monstros.filter((m) => m.x > PORTA)
    e.chefe = { x: MUNDO - 44, y: CHAO, vida: cfg.vidaDoChefe, vidaMax: cfg.vidaDoChefe, figura: 18 + Math.floor(sorteio() * 18) }
    e.proximoDoChefe = e.tempo + 2
    e.aviso = 'Chefão!'
  }
  // estrelas valem pontos e corações devolvem uma vida (só se faltar alguma)
  e.itens = e.itens.filter((it) => {
    if (Math.abs(it.x - e.x) > 11 || Math.abs(it.y - e.y) > 16) return true
    if (it.tipo === 'estrela') {
      e.pontos += 50
      e.aviso = 'Estrela! +50'
      return false
    }
    if (e.vidas >= cfg.vidas) return true
    e.vidas += 1
    e.aviso = 'Ganhou uma vida!'
    return false
  })
  if (e.chefe && e.tempo >= e.proximoDoChefe) {
    e.monstros.push(criarMonstro(e, nivel, sorteio, true, e.chefe.x - 30))
    e.proximoDoChefe = e.tempo + 2.4 / cfg.velocidade
  }

  for (const m of e.monstros) m.x += m.vx * dt
  for (const t of e.tiros) t.x += t.vx * dt
  e.tiros = e.tiros.filter((t) => t.x > -4 && t.x < MUNDO + 4 && Math.abs(t.x - t.origem) < ALCANCE)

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
    e.chefe.x = MUNDO - 44 + Math.sin(e.tempo * 1.2) * 14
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
