// Estrago dos carros: onde cada batida pegou, o quanto amassou e que peças se soltaram.
// Só muda a aparência. O jeito de dirigir continua o mesmo.

/** Peças que podem cair: para-choques, espelhos e saias. Esquerda é o lado positivo de x. */
export const PECAS = ['frente', 'tras', 'espelhoE', 'espelhoD', 'saiaE', 'saiaD'] as const
export type Peca = (typeof PECAS)[number]

/** Pancada vista de dentro do carro: x para a esquerda, z para a frente. */
export interface Golpe {
  x: number
  z: number
  /** Para onde a lataria é empurrada (tamanho 1). */
  dx: number
  dz: number
  /** Velocidade da pancada, em m/s. */
  forca: number
}

export interface Amassado {
  x: number
  z: number
  dx: number
  dz: number
  /** Quanto entrou, em metros. */
  fundo: number
  /** Tamanho da área, em metros. */
  raio: number
  /** Pintura raspada, de 0 a 1. */
  risco: number
}

export interface Lugar { x: number; z: number; direcao: number; u: number; v: number }
export interface Queda extends Lugar { peca: Peca }

export interface Estrago {
  amassados: Amassado[]
  /** Peças que já não estão no carro. */
  soltas: Set<Peca>
  /** Pancadas somadas em cada peça. */
  cansaco: Record<Peca, number>
  /** Tudo o que caiu desde a largada, e onde. Fica na pista mesmo depois do conserto. */
  quedas: Queda[]
  /** Tudo o que aconteceu, em ordem; `null` é o conserto nos boxes. O replay refaz por aqui. */
  diario: ({ golpe: Golpe; lugar: Lugar } | null)[]
}

/** Meia largura e meio comprimento usados para achar o ponto da lataria. */
const MEIO = 0.94
const PONTA = 2.2
/** Abaixo disto não marca; abaixo do segundo, só risca. */
export const RISCA = 1
export const AMASSA = 3
export const MAXIMO = 6
/** Quanto cada peça aguenta, em m/s somados. */
const AGUENTA: Record<Peca, number> = { frente: 10, tras: 10, espelhoE: 5, espelhoD: 5, saiaE: 9, saiaD: 9 }

export const novoEstrago = (): Estrago => ({
  amassados: [],
  soltas: new Set(),
  cansaco: { frente: 0, tras: 0, espelhoE: 0, espelhoD: 0, saiaE: 0, saiaD: 0 },
  quedas: [],
  diario: [],
})

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/**
 * Pancada que vem da direção do mundo (nx, nz), apontando do carro para o que ele acertou.
 * `ao` diz em que altura do comprimento pegou, em metros a partir do meio.
 */
export function golpear(direcao: number, nx: number, nz: number, ao: number, forca: number): Golpe {
  const lado = nx * Math.cos(direcao) - nz * Math.sin(direcao)
  const frente = nx * Math.sin(direcao) + nz * Math.cos(direcao)
  // Do ponto do eixo do carro até a beirada, no rumo da pancada
  const z0 = limitar(ao, -PONTA, PONTA)
  const ateLado = Math.abs(lado) > 0.001 ? MEIO / Math.abs(lado) : Infinity
  const atePonta = Math.abs(frente) > 0.001 ? (PONTA - z0 * Math.sign(frente)) / Math.abs(frente) : Infinity
  const t = Math.min(ateLado, atePonta)
  return { x: limitar(lado * t, -MEIO, MEIO), z: limitar(z0 + frente * t, -PONTA, PONTA), dx: -lado, dz: -frente, forca }
}

/** Peças que ficam onde a pancada pegou. */
function atingidas({ x, z }: Golpe): Peca[] {
  if (z > 1.7) return ['frente']
  if (z < -1.7) return ['tras']
  if (Math.abs(x) < 0.7) return []
  const e = x > 0
  const lista: Peca[] = []
  if (z > -0.5 && z < 1.4) lista.push(e ? 'espelhoE' : 'espelhoD')
  if (Math.abs(z) < 1.4) lista.push(e ? 'saiaE' : 'saiaD')
  // Pancada na quina também força o para-choque
  if (z > 1.1) lista.push('frente')
  if (z < -1.1) lista.push('tras')
  return lista
}

/** Soma uma pancada. Devolve as peças que caíram com ela. */
export function bateu(e: Estrago, golpe: Golpe, lugar: Lugar): Peca[] {
  if (golpe.forca < RISCA) return []
  e.diario.push({ golpe, lugar })
  const deLado = Math.abs(golpe.x) > 0.9 && Math.abs(golpe.z) < 1.8
  const fundo = golpe.forca < AMASSA ? 0 : Math.min(0.2, 0.03 + (golpe.forca - AMASSA) * 0.016)
  const risco = Math.min(1, 0.3 + golpe.forca * 0.07)
  // De lado a lataria tem a roda por dentro: entra menos
  const teto = deLado ? 0.13 : 0.3
  const raio = 0.45 + Math.min(0.45, golpe.forca * 0.035)
  const perto = e.amassados.find((a) => Math.hypot(a.x - golpe.x, a.z - golpe.z) < 0.6)
  if (perto) {
    // Mesmo lugar: afunda mais um pouco, sem somar tudo
    perto.fundo = Math.min(teto, Math.max(perto.fundo, fundo) + Math.min(perto.fundo, fundo) * 0.4)
    perto.raio = Math.max(perto.raio, raio)
    perto.risco = Math.min(1, perto.risco + risco * 0.4)
  } else {
    const novo = { x: golpe.x, z: golpe.z, dx: golpe.dx, dz: golpe.dz, fundo: Math.min(teto, fundo), raio, risco }
    if (e.amassados.length < MAXIMO) e.amassados.push(novo)
    else {
      // Sem espaço: troca a marca mais fraca, se esta for mais forte
      const fraca = e.amassados.reduce((a, b) => (b.fundo * 4 + b.risco < a.fundo * 4 + a.risco ? b : a))
      if (fundo * 4 + risco > fraca.fundo * 4 + fraca.risco) e.amassados[e.amassados.indexOf(fraca)] = novo
    }
  }
  const cairam: Peca[] = []
  // Encostada leve não cansa a peça: só pancada de verdade derruba
  const pesa = Math.max(0, golpe.forca - 1.5)
  for (const p of atingidas(golpe)) {
    e.cansaco[p] += pesa
    if (e.soltas.has(p) || e.cansaco[p] < AGUENTA[p]) continue
    e.soltas.add(p)
    e.quedas.push({ ...lugar, peca: p })
    cairam.push(p)
  }
  return cairam
}

/** Parada nos boxes: lataria e peças novas. O que caiu continua na pista. */
export function consertar(e: Estrago) {
  if (!e.amassados.length && !e.soltas.size) return
  e.diario.push(null)
  e.amassados = []
  e.soltas = new Set()
  e.cansaco = novoEstrago().cansaco
}

/** Refaz o estrago a partir do diário de outro carro, até o lance `ate`. */
export function refazer(e: Estrago, diario: Estrago['diario'], ate: number) {
  for (let i = e.diario.length; i < ate; i++) {
    const d = diario[i]
    if (d) bateu(e, d.golpe, d.lugar)
    else consertar(e)
  }
}
