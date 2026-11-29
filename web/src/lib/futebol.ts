import type { NivelDoJogo, Sorteio } from './jogos'

// Futebol espacial 3 contra 3. Você controla o jogador da equipe Sol mais perto
// da bola; os outros cinco são do computador. A regra é pura (sem tela).

export const CAMPO = { largura: 280, altura: 120 }
export const GOL = { de: 40, ate: 80 }
export const DURACAO = 90

export type Equipe = 'sol' | 'gelo'

export interface Jogador {
  equipe: Equipe
  x: number
  y: number
  vx: number
  vy: number
  /** Para onde olha: -1, 0 ou 1 em cada eixo (nunca os dois zero). */
  fx: number
  fy: number
  /** Posição de origem (formação). */
  ox: number
  oy: number
  recarga: number
}

export interface Bola {
  x: number
  y: number
  vx: number
  vy: number
}

export interface Estado {
  tempo: number
  restante: number
  jogadores: Jogador[]
  bola: Bola
  sol: number
  gelo: number
  /** Segundos de pausa depois de um gol. */
  pausa: number
  /** Último aviso (“Gol do Sol!”). */
  aviso: string
  fim: boolean
  controlado: number
  /** Jogador do Gelo comandado por um colega (-1 quando o Gelo é todo do computador). */
  controladoGelo: number
}

export interface Entrada {
  esquerda: boolean
  direita: boolean
  cima: boolean
  baixo: boolean
  chute: boolean
  /** Toca a bola para o colega mais bem posicionado. */
  passe: boolean
}

export const SEM_ENTRADA: Entrada = { esquerda: false, direita: false, cima: false, baixo: false, chute: false, passe: false }

const FORMACAO: Record<Equipe, Array<[number, number]>> = {
  sol: [[70, 60], [110, 25], [110, 95]],
  gelo: [[210, 60], [170, 25], [170, 95]],
}

function jogadoresIniciais(): Jogador[] {
  const out: Jogador[] = []
  for (const equipe of ['sol', 'gelo'] as Equipe[]) {
    for (const [x, y] of FORMACAO[equipe]) {
      out.push({ equipe, x, y, vx: 0, vy: 0, fx: equipe === 'sol' ? 1 : -1, fy: 0, ox: x, oy: y, recarga: 0 })
    }
  }
  return out
}

export function novoEstado(): Estado {
  return {
    tempo: 0,
    restante: DURACAO,
    jogadores: jogadoresIniciais(),
    bola: { x: CAMPO.largura / 2, y: CAMPO.altura / 2, vx: 0, vy: 0 },
    sol: 0,
    gelo: 0,
    pausa: 1,
    aviso: 'Valendo!',
    fim: false,
    controlado: 0,
    controladoGelo: -1,
  }
}

const VEL_JOGADOR = 64
const VEL_COMPUTADOR: Record<NivelDoJogo, number> = { facil: 44, medio: 54, dificil: 64 }
/** Erro máximo (em pixels do campo) da mira do computador: a boca do gol tem 40, então erro maior acerta menos. */
const ERRO_DE_MIRA: Record<NivelDoJogo, number> = { facil: 260, medio: 150, dificil: 70 }
const FORCA_DO_CHUTE = 190
const ALCANCE = 9
const FORCA_DO_PASSE = 120

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by)

function maisPertoDaBola(e: Estado, equipe: Equipe): number {
  let melhor = -1
  let d = Infinity
  e.jogadores.forEach((j, i) => {
    if (j.equipe !== equipe) return
    const dd = dist(j.x, j.y, e.bola.x, e.bola.y)
    if (dd < d) {
      d = dd
      melhor = i
    }
  })
  return melhor
}

function reiniciar(e: Estado, quemSofreu: Equipe) {
  e.jogadores = jogadoresIniciais()
  e.bola = { x: CAMPO.largura / 2, y: CAMPO.altura / 2, vx: 0, vy: 0 }
  // quem sofreu o gol começa com a bola: ela fica do lado dele
  e.bola.x += quemSofreu === 'sol' ? -6 : 6
  e.pausa = 1.4
}

function chutar(j: Jogador, e: Estado, dx: number, dy: number, forca: number, recarga = 0.35) {
  const n = Math.hypot(dx, dy) || 1
  e.bola.vx = (dx / n) * forca
  e.bola.vy = (dy / n) * forca
  j.recarga = recarga
}

/** Toca a bola para o colega mais bem posicionado: o que está mais para a frente do lado em que o jogador olha. */
function passarBola(e: Estado, j: Jogador) {
  let alvo: Jogador | null = null
  let melhor = -Infinity
  for (const c of e.jogadores) {
    if (c === j || c.equipe !== j.equipe) continue
    // pontua quem está na direção do olhar e perto o bastante
    const dx = c.x - j.x
    const dy = c.y - j.y
    const n = Math.hypot(dx, dy) || 1
    const frente = (dx * j.fx + dy * j.fy) / n
    const ponto = frente * 100 - n * 0.4
    if (ponto > melhor) {
      melhor = ponto
      alvo = c
    }
  }
  if (!alvo) return
  // mira um pouco à frente de onde o colega está indo
  chutar(j, e, alvo.x + alvo.vx * 0.25 - j.x, alvo.y + alvo.vy * 0.25 - j.y, FORCA_DO_PASSE, 0.3)
}

/** Avança o jogo `dt` segundos. Muda o estado e o devolve. */
/** Com `entGelo`, um colega comanda o jogador do Gelo mais perto da bola. */
export function passo(e: Estado, ent: Entrada, dt: number, nivel: NivelDoJogo, sorteio: Sorteio, entGelo?: Entrada): Estado {
  if (e.fim) return e
  e.tempo += dt
  if (e.pausa > 0) {
    e.pausa = Math.max(0, e.pausa - dt)
    return e
  }
  e.restante = Math.max(0, e.restante - dt)
  if (e.restante === 0) {
    e.fim = true
    e.aviso = e.sol > e.gelo ? 'Fim de jogo: o Sol venceu!' : e.sol < e.gelo ? 'Fim de jogo: o Gelo venceu.' : 'Fim de jogo: empate.'
    return e
  }

  e.controlado = maisPertoDaBola(e, 'sol')
  e.controladoGelo = entGelo ? maisPertoDaBola(e, 'gelo') : -1
  const { bola } = e
  // só quem está mais perto da bola (de qualquer time) conduz: evita puxões brigando
  let dono = -1
  let menor = Infinity
  e.jogadores.forEach((j, i) => {
    const dd = dist(j.x, j.y, bola.x, bola.y)
    if (dd < menor) {
      menor = dd
      dono = i
    }
  })

  e.jogadores.forEach((j, i) => {
    j.recarga = Math.max(0, j.recarga - dt)
    let dx = 0
    let dy = 0
    let velocidade = VEL_COMPUTADOR[nivel]
    let quer_chutar = false
    let quer_passar = false
    const humano = j.equipe === 'sol' ? (i === e.controlado ? ent : null) : entGelo && i === e.controladoGelo ? entGelo : null
    if (humano) {
      dx = (humano.direita ? 1 : 0) - (humano.esquerda ? 1 : 0)
      dy = (humano.baixo ? 1 : 0) - (humano.cima ? 1 : 0)
      velocidade = VEL_JOGADOR
      quer_chutar = humano.chute
      quer_passar = humano.passe
    } else {
      // computador
      const meu = maisPertoDaBola(e, j.equipe) === i
      const golX = j.equipe === 'sol' ? CAMPO.largura : 0
      const tenho = dist(j.x, j.y, bola.x, bola.y) < ALCANCE
      let alvoX: number
      let alvoY: number
      if (meu) {
        if (tenho) {
          alvoX = golX
          alvoY = CAMPO.altura / 2
          const perto = Math.abs(j.x - golX) < 95
          if (perto && j.recarga === 0) {
            const erro = (sorteio() - 0.5) * 2 * ERRO_DE_MIRA[nivel]
            chutar(j, e, golX - j.x, (GOL.de + GOL.ate) / 2 + erro - j.y, FORCA_DO_CHUTE, 1.1)
          }
        } else {
          alvoX = bola.x
          alvoY = bola.y
        }
      } else {
        // fica entre a formação e a bola
        alvoX = j.ox * 0.5 + bola.x * 0.5
        alvoY = j.oy
      }
      dx = alvoX - j.x
      dy = alvoY - j.y
      const n = Math.hypot(dx, dy)
      if (n < 2) {
        dx = 0
        dy = 0
      } else {
        dx /= n
        dy /= n
      }
    }
    const n = Math.hypot(dx, dy)
    if (n > 0) {
      dx /= n
      dy /= n
      j.fx = Math.round(dx)
      j.fy = Math.round(dy)
      if (j.fx === 0 && j.fy === 0) j.fx = dx > 0 ? 1 : -1
    }
    j.vx = dx * velocidade
    j.vy = dy * velocidade
    j.x = Math.max(4, Math.min(CAMPO.largura - 4, j.x + j.vx * dt))
    j.y = Math.max(4, Math.min(CAMPO.altura - 4, j.y + j.vy * dt))

    const d = dist(j.x, j.y, bola.x, bola.y)
    if (d < ALCANCE && j.recarga === 0) {
      if (quer_passar) passarBola(e, j)
      else if (quer_chutar) chutar(j, e, j.fx, j.fy, FORCA_DO_CHUTE)
      else if (i === dono && (n > 0 || Math.hypot(bola.vx, bola.vy) < 25)) {
        // conduz a bola: ela fica presa aos pés, na frente de quem corre, em qualquer direção
        const alvoX = j.x + j.fx * 5
        const alvoY = j.y + 2 + j.fy * 3
        const puxa = Math.min(1, dt * 16)
        bola.x += (alvoX - bola.x) * puxa
        bola.y += (alvoY - bola.y) * puxa
        bola.vx = j.vx
        bola.vy = j.vy
      }
    }
  })

  // bola
  bola.x += bola.vx * dt
  bola.y += bola.vy * dt
  const atrito = Math.pow(0.35, dt)
  bola.vx *= atrito
  bola.vy *= atrito
  if (bola.y < 3) {
    bola.y = 3
    bola.vy = Math.abs(bola.vy)
  }
  if (bola.y > CAMPO.altura - 3) {
    bola.y = CAMPO.altura - 3
    bola.vy = -Math.abs(bola.vy)
  }
  const naBoca = bola.y > GOL.de && bola.y < GOL.ate
  // Na boca do gol a bola segue até cruzar a linha (sem quicar antes); fora dela, bate na parede.
  if (bola.x > CAMPO.largura && naBoca) {
    e.sol += 1
    e.aviso = 'Gol do Sol!'
    reiniciar(e, 'gelo')
  } else if (bola.x < 0 && naBoca) {
    e.gelo += 1
    e.aviso = 'Gol do Gelo!'
    reiniciar(e, 'sol')
  } else if (bola.x > CAMPO.largura - 2 && !naBoca) {
    bola.x = CAMPO.largura - 2
    bola.vx = -Math.abs(bola.vx)
  } else if (bola.x < 2 && !naBoca) {
    bola.x = 2
    bola.vx = Math.abs(bola.vx)
  }
  return e
}

export function resultado(e: Estado): 'ganhou' | 'empate' | 'perdeu' {
  return e.sol > e.gelo ? 'ganhou' : e.sol < e.gelo ? 'perdeu' : 'empate'
}

const MULTIPLICADOR: Record<NivelDoJogo, number> = { facil: 1, medio: 1.5, dificil: 2 }

/** Gols valem 100; vitória dá 300, empate 100; o nível multiplica. */
export function pontosDoFutebol(nivel: NivelDoJogo, sol: number, gelo: number): number {
  const base = sol * 100 + (sol > gelo ? 300 : sol === gelo ? 100 : 0)
  return Math.round(base * MULTIPLICADOR[nivel])
}

export function resumoDoFutebol(e: Estado): string {
  return `Sol ${e.sol} × ${e.gelo} Gelo`
}
