// Traçado de corrida: o caminho mais aberto que cabe na pista. Entra por fora, encosta por dentro no
// meio da curva e sai por fora, sempre virando aos poucos. Diz também a velocidade certa em cada ponto.
import { ASFALTO, MOLHADO } from './fisica'
import { LARGURA, type Pista } from './pista'

/** Até onde a linha chega do eixo: sobra a metade do carro e um palmo. */
const BEIRA = LARGURA / 2 - 1.7
const MAXIMA = 66

export interface Tracado {
  passo: number
  /** Afastamento do eixo da pista em cada ponto. */
  lado: Float64Array
  /** Velocidade (m/s) com que dá para passar e ainda frear para o que vem depois. */
  segura: Float64Array
}

/** Curva o mínimo possível: vai ajustando cada ponto entre os vizinhos, do traço grosso ao fino. */
function abrir(pista: Pista) {
  let lado = new Float64Array(0)
  for (const metros of [24, 12, 6, 3]) {
    const n = Math.round(pista.volta / metros)
    const antes = lado
    lado = Float64Array.from({ length: n }, (_, i) => {
      if (!antes.length) return 0
      const f = (i / n) * antes.length
      const k = Math.floor(f)
      return antes[k]! + (antes[(k + 1) % antes.length]! - antes[k]!) * (f - k)
    })
    const eixo = Array.from({ length: n }, (_, i) => pista.ponto((i * pista.volta) / n))
    const nx = Float64Array.from(eixo, (p) => -Math.cos(p.direcao))
    const nz = Float64Array.from(eixo, (p) => Math.sin(p.direcao))
    const x = Float64Array.from(eixo, (p, i) => p.x + nx[i]! * lado[i]!)
    const z = Float64Array.from(eixo, (p, i) => p.z + nz[i]! * lado[i]!)
    for (let vez = 0; vez < 400; vez++)
      for (let i = 0; i < n; i++) {
        const [a, b, d, e] = [(i + n - 2) % n, (i + n - 1) % n, (i + 1) % n, (i + 2) % n]
        const puxa =
          nx[i]! * (x[a]! - 4 * x[b]! + 6 * x[i]! - 4 * x[d]! + x[e]!) + nz[i]! * (z[a]! - 4 * z[b]! + 6 * z[i]! - 4 * z[d]! + z[e]!)
        const novo = Math.min(BEIRA, Math.max(-BEIRA, lado[i]! - (puxa / 6) * 1.6))
        x[i]! += nx[i]! * (novo - lado[i]!)
        z[i]! += nz[i]! * (novo - lado[i]!)
        lado[i] = novo
      }
  }
  return lado
}

export function tracar(pista: Pista, habilidade = 0.88): Tracado {
  const lado = abrir(pista)
  const n = lado.length
  const passo = pista.volta / n
  const chao = pista.molhada ? MOLHADO / ASFALTO : 1
  const p = Array.from(lado, (l, i) => pista.ponto(i * passo, l))
  const segura = Float64Array.from(p, (b, i) => {
    // Curva medida em 24 metros, para um ponto torto não virar uma freada
    const [a, c] = [p[(i + n - 4) % n]!, p[(i + 4) % n]!]
    const giro = Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z)
    const curva = Math.abs(Math.atan2(Math.sin(giro), Math.cos(giro))) / (4 * passo)
    return Math.min(MAXIMA, Math.sqrt((15 * chao * habilidade ** 2 * (1 + 0.8 * Math.abs(pista.inclinacao(i * passo)))) / Math.max(curva, 0.0005)))
  })
  // De trás para a frente: quanto dá para trazer de velocidade até cada ponto
  for (let i = 2 * n - 1; i >= 0; i--)
    segura[i % n] = Math.min(segura[i % n]!, Math.sqrt(segura[(i + 1) % n]! ** 2 + 2 * 6.5 * chao * passo))
  return { passo, lado, segura }
}
