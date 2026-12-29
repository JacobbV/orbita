// Traçado da pista. Coordenadas no chão: x e z, em metros. `lado` é o
// afastamento do eixo: positivo para a direita de quem corre.

import type { Chuva } from './clima'

export const LARGURA = 14
/** Distância do eixo da pista até a mureta. */
export const MURETA = 19
const PASSO = 2

export interface Ponto {
  x: number
  z: number
}

export interface Pista {
  /** Comprimento de uma volta, em metros. */
  volta: number
  /** Ponto do eixo a `s` metros da largada, deslocado `lado` metros. */
  ponto(s: number, lado?: number): Ponto & { direcao: number }
  /** Curvatura (1/raio), positiva nas curvas para a esquerda. */
  curvatura(s: number): number
  localizar(p: Ponto): { s: number; lado: number }
  /** Quanto a pista tomba em `s`: metros que sobe a cada metro para a direita. Zero fora das curvas inclinadas. */
  inclinacao(s: number): number
  /** Quanto chove: molhada, o pneu segura menos. */
  chuva: Chuva
}

/** Curva inclinada: onde começa e termina, em metros, e quanto tomba. */
export interface Inclinada {
  de: number
  ate: number
  quanto: number
}
/** Metros para a pista ir de plana a inclinada. */
const TRANSICAO = 60

const menorAngulo = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** Curva suave e fechada que passa por todos os pontos (Catmull-Rom). */
function suavizar(pontos: readonly (readonly [number, number])[]) {
  const n = pontos.length
  const fino: Ponto[] = []
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => pontos[(i + k + n) % n]!) as [
      readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number],
    ]
    for (let j = 0; j < 200; j++) {
      const t = j / 200
      const eixo = (k: 0 | 1) =>
        0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)
      fino.push({ x: eixo(0), z: eixo(1) })
    }
  }
  return fino
}

export function criarPista(pontos: readonly (readonly [number, number])[], inclinadas: readonly Inclinada[] = [], chuva: Chuva = 0): Pista {
  const fino = suavizar(pontos)
  const acumulado = [0]
  for (let i = 1; i <= fino.length; i++) {
    const a = fino[i - 1]!
    const b = fino[i % fino.length]!
    acumulado.push(acumulado[i - 1]! + Math.hypot(b.x - a.x, b.z - a.z))
  }
  const volta = acumulado[fino.length]!
  const n = Math.round(volta / PASSO)
  const passo = volta / n

  // Amostras a cada 2 metros
  const xs = new Float64Array(n)
  const zs = new Float64Array(n)
  for (let i = 0, j = 0; i < n; i++) {
    while (acumulado[j + 1]! < i * passo) j++
    const t = (i * passo - acumulado[j]!) / (acumulado[j + 1]! - acumulado[j]!)
    const a = fino[j]!
    const b = fino[(j + 1) % fino.length]!
    xs[i] = a.x + (b.x - a.x) * t
    zs[i] = a.z + (b.z - a.z) * t
  }
  const volteia = (i: number) => ((i % n) + n) % n
  const dirs = Float64Array.from(xs, (_, i) =>
    Math.atan2(xs[volteia(i + 1)]! - xs[volteia(i - 1)]!, zs[volteia(i + 1)]! - zs[volteia(i - 1)]!),
  )
  const curvas = Float64Array.from(xs, (_, i) => menorAngulo(dirs[volteia(i + 3)]! - dirs[volteia(i - 3)]!) / (6 * passo))

  function ponto(s: number, lado = 0) {
    const f = (((s % volta) + volta) % volta) / passo
    const i = Math.floor(f) % n
    const t = f - Math.floor(f)
    const k = (i + 1) % n
    const direcao = dirs[i]! + menorAngulo(dirs[k]! - dirs[i]!) * t
    return {
      x: xs[i]! + (xs[k]! - xs[i]!) * t - Math.cos(direcao) * lado,
      z: zs[i]! + (zs[k]! - zs[i]!) * t + Math.sin(direcao) * lado,
      direcao,
    }
  }

  function localizar({ x, z }: Ponto) {
    let melhor = 0
    let menor = Infinity
    for (let i = 0; i < n; i++) {
      const d = (xs[i]! - x) ** 2 + (zs[i]! - z) ** 2
      if (d < menor) {
        menor = d
        melhor = i
      }
    }
    // Refina a posição ao longo da pista, andando na direção do trecho
    let s = melhor * passo
    let p = ponto(s)
    for (let i = 0; i < 4; i++) {
      const frente = (x - p.x) * Math.sin(p.direcao) + (z - p.z) * Math.cos(p.direcao)
      s += Math.min(PASSO, Math.max(-PASSO, frente * 0.8))
      p = ponto(s)
    }
    return {
      s: ((s % volta) + volta) % volta,
      lado: -(x - p.x) * Math.cos(p.direcao) + (z - p.z) * Math.sin(p.direcao),
    }
  }

  const curvatura = (s: number) => curvas[volteia(Math.round(s / passo))]!
  // Tomba para o lado de dentro de cada curva
  const tombos = inclinadas.map((i) => ({ ...i, sentido: Math.sign(curvatura((i.de + i.ate) / 2)) }))
  function inclinacao(s: number) {
    for (const { de, ate, quanto, sentido } of tombos) {
      const t = Math.min(1, Math.max(0, Math.min(s - de + TRANSICAO, ate + TRANSICAO - s) / TRANSICAO))
      if (t > 0) return sentido * quanto * t * t * (3 - 2 * t)
    }
    return 0
  }
  return { volta, ponto, localizar, curvatura, inclinacao, chuva }
}

/**
 * Traçado feito de retas ligadas por curvas redondas. Cada canto é
 * [x, z, raio da curva]. Devolve pontos próximos, para `criarPista`,
 * começando `inicio` metros depois da primeira curva, onde fica a largada.
 */
export function arredondar(cantos: readonly (readonly [number, number, number])[], inicio = 90, passo = 14) {
  const n = cantos.length
  const pontos: [number, number][] = []
  const reta = (a: readonly [number, number], b: readonly [number, number]) => {
    const partes = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / passo))
    for (let i = 0; i < partes; i++) pontos.push([a[0] + ((b[0] - a[0]) * i) / partes, a[1] + ((b[1] - a[1]) * i) / partes])
  }
  const curvas = cantos.map(([x, z, raio], i) => {
    const [ax, az] = cantos[(i + n - 1) % n]!
    const [bx, bz] = cantos[(i + 1) % n]!
    const chega = Math.atan2(x - ax, z - az)
    const sai = Math.atan2(bx - x, bz - z)
    const giro = menorAngulo(sai - chega)
    const recuo = raio * Math.tan(Math.abs(giro) / 2)
    const inicio = [x - Math.sin(chega) * recuo, z - Math.cos(chega) * recuo] as const
    const lado = Math.sign(giro)
    const centro = [inicio[0] + Math.cos(chega) * raio * lado, inicio[1] - Math.sin(chega) * raio * lado] as const
    const em = (d: number) => [centro[0] - Math.cos(d) * raio * lado, centro[1] + Math.sin(d) * raio * lado] as const
    return { chega, giro, raio, inicio, fim: em(sai), em }
  })
  let largada = 0
  curvas.forEach((c, i) => {
    const partes = Math.max(2, Math.round((Math.abs(c.giro) * c.raio) / passo))
    for (let k = 0; k < partes; k++) pontos.push([...c.em(c.chega + (c.giro * k) / partes)])
    if (i === 0) largada = pontos.length + Math.round(inicio / passo)
    reta(c.fim, curvas[(i + 1) % n]!.inicio)
  })
  return [...pontos.slice(largada), ...pontos.slice(0, largada)]
}

/** Autódromo da Serra: reta longa, curvas em S e um retorno. */
export const SERRA = criarPista([
  [0, 0], [0, 130], [0, 260], [0, 390], [35, 500], [135, 555], [245, 520], [320, 435],
  [420, 400], [530, 440], [640, 480], [745, 430], [775, 320], [710, 225], [600, 190], [490, 215],
  [385, 235], [300, 180], [290, 75], [350, -20], [380, -125], [320, -220], [205, -250], [85, -220], [15, -125],
], [{ de: 1175, ate: 1690, quanto: 0.13 }])

/** Mureta: segura o carro, tira velocidade e o alinha com a pista, para ele não ficar preso. */
export function encostarNaMureta(
  pista: Pista,
  c: Ponto & { direcao: number; u: number; v: number; giro: number },
  dt: number,
) {
  const onde = pista.localizar(c)
  if (Math.abs(onde.lado) <= MURETA) return onde
  const p = pista.ponto(onde.s, Math.sign(onde.lado) * MURETA)
  c.x = p.x
  c.z = p.z
  c.v = 0
  c.giro = 0
  const rumo = Math.cos(c.direcao - p.direcao) >= 0 ? p.direcao : p.direcao + Math.PI
  const desvio = menorAngulo(rumo - c.direcao)
  // Quanto mais de frente a batida, mais velocidade se perde
  c.u *= Math.exp(-dt * (0.3 + 8 * Math.abs(Math.sin(desvio))))
  c.direcao += desvio * (1 - Math.exp(-10 * dt))
  return onde
}
