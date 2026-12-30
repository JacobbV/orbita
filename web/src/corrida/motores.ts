// O ronco de cada carro. Em vez de um tom de sintetizador, o jogo monta o som
// como num motor de verdade: uma explosão por cilindro, na ordem certa, que
// passa pelo escapamento. Cada motor é gravado em vários giros ao abrir a corrida.
import type { NomeDoEstilo } from './carro3d'

export interface Motor {
  /** Momento de cada explosão, em graus, nas duas voltas do virabrequim (0 a 720), e a saída de escape de cada uma. */
  explosoes: [number, 0 | 1][]
  /** Giro em ponto morto e no limite. */
  giro: [number, number]
  /** Comprimento de cada cano, em metros: mais longo, mais grave. */
  canos: [number, number]
  /** Frequências em que a lataria e o escape ressoam: [Hz, ganho, estreiteza]. */
  corpo: [number, number, number][]
  /** Quanto dura cada explosão, em segundos. */
  estalo: number
  /** Sopro de ar e aspereza (0 a 1). */
  sopro: number
  aspero: number
  /** Assobio da turbina e estouros ao tirar o pé (0 a 1). */
  turbina: number
  estouros: number
}

export const MOTORES: Record<NomeDoEstilo, Motor> = {
  // Dez cilindros, girador: grito agudo e limpo
  esportivo: {
    explosoes: Array.from({ length: 10 }, (_, i) => [i * 72 + (i % 2 ? -5 : 0), (i % 2) as 0 | 1]),
    giro: [1100, 8600], canos: [0.62, 0.7],
    corpo: [[240, 0.7, 2], [720, 1, 2.5], [1650, 0.8, 3], [3100, 0.35, 3]],
    estalo: 0.0011, sopro: 0.24, aspero: 0.5, turbina: 0, estouros: 0.6,
  },
  // Oito cilindros em V, explosões desiguais em cada lado: borbulha grave
  gt: {
    explosoes: [[0, 0], [90, 1], [180, 0], [270, 0], [360, 1], [450, 0], [540, 1], [630, 1]],
    giro: [750, 6400], canos: [1.35, 1.75],
    corpo: [[95, 1.3, 1.6], [210, 1, 2], [480, 0.7, 2.2], [1250, 0.3, 2]],
    estalo: 0.0026, sopro: 0.2, aspero: 0.75, turbina: 0, estouros: 1,
  },
  // Quatro cilindros com turbina: rouco, anasalado, com sopro
  hatch: {
    explosoes: [[0, 0], [180, 0], [360, 0], [540, 0]],
    giro: [950, 7100], canos: [0.95, 0.95],
    corpo: [[160, 0.9, 2], [390, 1.1, 3], [900, 0.8, 3], [2100, 0.3, 2.5]],
    estalo: 0.0019, sopro: 0.34, aspero: 0.6, turbina: 1, estouros: 0.35,
  },
  // Oito cilindros grandes e lentos: ronco bem grave
  suv: {
    explosoes: [[0, 0], [90, 1], [180, 0], [270, 0], [360, 1], [450, 0], [540, 1], [630, 1]],
    giro: [700, 5400], canos: [1.6, 2],
    corpo: [[80, 1.4, 1.6], [180, 1, 2], [420, 0.6, 2.2], [1100, 0.25, 2]],
    estalo: 0.003, sopro: 0.22, aspero: 0.6, turbina: 0, estouros: 0.4,
  },
  // Quatro cilindros mais cheio e mais calmo que o do hatch
  seda: {
    explosoes: [[0, 0], [180, 1], [360, 0], [540, 1]],
    giro: [900, 6600], canos: [1.15, 1.25],
    corpo: [[130, 1, 2], [330, 1, 2.6], [780, 0.7, 3], [1900, 0.25, 2.5]],
    estalo: 0.0021, sopro: 0.26, aspero: 0.45, turbina: 0.6, estouros: 0.3,
  },
  // Oito cilindros de corrida, explosões iguais: grito cheio
  prototipo: {
    explosoes: Array.from({ length: 8 }, (_, i) => [i * 90, (i % 2) as 0 | 1]),
    giro: [1300, 8200], canos: [0.55, 0.6],
    corpo: [[210, 0.8, 2], [640, 1.1, 2.5], [1500, 0.8, 3], [2900, 0.4, 3]],
    estalo: 0.0012, sopro: 0.28, aspero: 0.7, turbina: 0, estouros: 0.9,
  },
}

/** Sorteio repetível, para o motor soar sempre igual. */
function sorteio(semente: number) {
  let s = semente
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

/** Filtro que realça uma frequência. */
function ressoar(x: Float32Array, taxa: number, hz: number, q: number) {
  const w = (2 * Math.PI * hz) / taxa
  const alfa = Math.sin(w) / (2 * q)
  const [b0, a1, a2] = [alfa / (1 + alfa), (-2 * Math.cos(w)) / (1 + alfa), (1 - alfa) / (1 + alfa)]
  const y = new Float32Array(x.length)
  let [x1, x2, y1, y2] = [0, 0, 0, 0]
  // Duas passadas: a segunda começa com o fim da primeira, e a emenda não estala
  for (let volta = 0; volta < 2; volta++)
    for (let i = 0; i < x.length; i++) {
      const v = b0 * (x[i]! - x2) - a1 * y1 - a2 * y2
      x2 = x1
      x1 = x[i]!
      y2 = y1
      y1 = y[i] = v
    }
  return y
}

/** Grava o motor em um giro só, num trecho que se repete sem emenda. `forca` 1 é pé embaixo; 0, motor freando. */
export function gravar(m: Motor, rpm: number, taxa: number, forca: number) {
  const ciclo = (120 / rpm) * taxa
  const ciclos = Math.max(8, Math.round((0.9 * taxa) / ciclo))
  const n = Math.round(ciclos * ciclo)
  const r = sorteio(Math.round(rpm) * 7 + m.explosoes.length)
  // Cada cilindro tem sua força, sempre a mesma: é o que tira o jeito de máquina
  const cilindros = m.explosoes.map(() => 0.82 + r() * 0.36)
  const saidas = [new Float32Array(n), new Float32Array(n)]
  const duracao = m.estalo * (0.75 + 0.25 * Math.sqrt(3000 / rpm)) * taxa
  const comprimento = Math.ceil(duracao * 9)
  for (let c = 0; c < ciclos; c++)
    m.explosoes.forEach(([grau, saida], k) => {
      const tremida = (r() - 0.5) * 0.004 * ciclo
      const inicio = ((c + grau / 720) * n) / ciclos + tremida
      const alto = cilindros[k]! * (1 - 0.14 * r()) * (forca > 0.5 ? 1 : 0.55 + 0.45 * r())
      const y = saidas[saida]!
      const i0 = Math.ceil(inicio)
      for (let i = 0; i < comprimento; i++) {
        const t = (i0 + i - inicio) / duracao
        // Pressão que sobe de uma vez, cai e puxa o ar de volta, com chiado de gás
        const onda = Math.min(1, t * 5) * Math.exp(-t) * (1 - 0.32 * t)
        const gas = (r() * 2 - 1) * m.sopro * (0.4 + 0.9 * forca) * Math.exp(-t * 0.55) * Math.min(1, t * 3)
        const onde = (((i0 + i) % n) + n) % n
        y[onde]! += alto * (onda + gas)
      }
    })
  // O cano devolve parte da onda, invertida, um instante depois
  const soma = new Float32Array(n)
  saidas.forEach((x, l) => {
    const atraso = Math.round(((2 * m.canos[l]!) / 480) * taxa)
    const y = new Float32Array(n)
    let liso = 0
    for (let volta = 0; volta < 3; volta++)
      for (let i = 0; i < n; i++) {
        const eco = y[(i - atraso + n * 2) % n]!
        liso += (eco - liso) * 0.55
        y[i] = x[i]! - 0.58 * liso
      }
    for (let i = 0; i < n; i++) soma[i]! += y[i]!
  })
  const saida = new Float32Array(n)
  for (let i = 0; i < n; i++) saida[i] = soma[i]! * 0.42
  for (const [hz, ganho, q] of m.corpo) {
    const y = ressoar(soma, taxa, hz, q)
    for (let i = 0; i < n; i++) saida[i]! += y[i]! * ganho * 1.5
  }
  // Tira o que não é som, iguala o volume e engrossa com um pouco de saturação
  let media = 0
  for (const v of saida) media += v / n
  let energia = 0
  for (let i = 0; i < n; i++) energia += (saida[i]! -= media) ** 2 / n
  const ganho = 0.3 / Math.sqrt(energia)
  const aperto = 1 + 2.4 * m.aspero * (0.35 + 0.65 * forca)
  let topo = 0
  energia = 0
  for (let i = 0; i < n; i++) {
    const v = (saida[i] = Math.tanh(saida[i]! * ganho * aperto))
    topo = Math.max(topo, Math.abs(v))
    energia += v * v / n
  }
  const volume = Math.min(0.28 / Math.sqrt(energia), 0.98 / topo)
  for (let i = 0; i < n; i++) saida[i]! *= volume
  return saida
}

/** Giros gravados: entre um e outro, o jogo mistura os dois mais próximos. */
export function girosGravados({ giro: [min, max] }: Motor) {
  const n = 6
  return Array.from({ length: n }, (_, i) => min * (max / min) ** (i / (n - 1)))
}
