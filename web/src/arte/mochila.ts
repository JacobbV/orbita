import { montarPixels, PADRAO_ALUNO, peca, type Escolhas } from './avatar'

// Mochila do Hangar (18/12/2026): o desenho de cada peça sozinha, sem o boneco.
// Não há arte nova: a peça é recortada da própria arte do avatar.

const CONTORNO = '#0b0e1c'

/** Boneco de referência para recortar as peças. */
const BONECO: Escolhas = { ...PADRAO_ALUNO }

export interface DesenhoDoItem {
  /** Grade só com os pixels da peça (null = transparente). */
  pixels: (string | null)[][]
  largura: number
  altura: number
}

const cache = new Map<string, DesenhoDoItem | null>()

/**
 * Pixels da peça sozinha: os que mudam quando ela sai do boneco. Assim a pele e
 * o corpo, que não mudam, ficam de fora. Depois ganha o contorno escuro do Órbita.
 */
export function desenhoDoItem(id: string): DesenhoDoItem | null {
  if (cache.has(id)) return cache.get(id)!
  const p = peca(id)
  if (!p || p.camada === 'fundo') {
    cache.set(id, null)
    return null
  }
  const camada = p.camada
  const com = montarPixels({ ...BONECO, [camada]: id })
  const sem = montarPixels({ ...BONECO, [camada]: undefined })
  const marcado = com.map((linha, y) =>
    linha.map((c, x) => !!c && c !== CONTORNO && c !== sem[y]![x]),
  )
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -1
  let y1 = -1
  marcado.forEach((linha, y) =>
    linha.forEach((m, x) => {
      if (!m) return
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }),
  )
  if (x1 < 0) {
    cache.set(id, null)
    return null
  }
  // Uma linha de folga em volta, para o contorno.
  const largura = x1 - x0 + 3
  const altura = y1 - y0 + 3
  const pixels: (string | null)[][] = Array.from({ length: altura }, (_, j) =>
    Array.from({ length: largura }, (_, i) => {
      const x = x0 + i - 1
      const y = y0 + j - 1
      return marcado[y]?.[x] ? com[y]![x]! : null
    }),
  )
  const cheio = (i: number, j: number) => !!pixels[j]?.[i] && pixels[j]![i] !== CONTORNO
  const contorno: [number, number][] = []
  for (let j = 0; j < altura; j++)
    for (let i = 0; i < largura; i++) {
      if (pixels[j]![i]) continue
      if (cheio(i - 1, j) || cheio(i + 1, j) || cheio(i, j - 1) || cheio(i, j + 1)) contorno.push([i, j])
    }
  for (const [i, j] of contorno) pixels[j]![i] = CONTORNO
  const desenho = { pixels, largura, altura }
  cache.set(id, desenho)
  return desenho
}

/** Retângulos SVG da peça sozinha (uma linha de pixels iguais vira um retângulo). */
export function retangulosDoItem(d: DesenhoDoItem): string {
  let svg = ''
  d.pixels.forEach((linha, y) => {
    let x = 0
    while (x < linha.length) {
      const cor = linha[x]
      let fim = x + 1
      while (fim < linha.length && linha[fim] === cor) fim++
      if (cor) svg += `<rect x="${x}" y="${y}" width="${fim - x}" height="1" fill="${cor}"/>`
      x = fim
    }
  })
  return svg
}
