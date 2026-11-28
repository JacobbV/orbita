// =============================================================================
// Peças do xadrez espacial em pixel art 14×14. Arte original, todos os direitos
// reservados (veja LICENCA-ARTE.md). Peão = ovo de alienígena, cavalo = alienígena
// de um olho só, bispo = foguete, torre = estação, rainha = planeta com anel e
// coroa, rei = sol com cruz. Equipe Sol (dourada) e equipe Gelo (ciano).
// =============================================================================

import type { Cor, Tipo } from '../lib/xadrez'

export const LADO_PECA = 14
export type PixelsDaPeca = (string | null)[][]

interface Paleta {
  o: string
  l: string
  s: string
  x: string
}
const PALETAS: Record<Cor, Paleta> = {
  b: { o: '#ffd25a', l: '#fff0a0', s: '#be9628', x: '#7a3c10' },
  p: { o: '#5ad2f0', l: '#c8f4ff', s: '#2a82aa', x: '#0b3a55' },
}
const CONTORNO = '#0b0e1c'

type Marca = '.' | 'o' | 'x' | 'f'

function grade(): Marca[][] {
  return Array.from({ length: LADO_PECA }, () => new Array<Marca>(LADO_PECA).fill('.'))
}
function ret(g: Marca[][], x0: number, y0: number, x1: number, y1: number, m: Marca = 'o') {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y]?.[x] !== undefined) (g[y] as Marca[])[x] = m
}
function elipse(g: Marca[][], cx: number, cy: number, rx: number, ry: number, m: Marca = 'o') {
  for (let y = 0; y < LADO_PECA; y++) for (let x = 0; x < LADO_PECA; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) (g[y] as Marca[])[x] = m
}

function forma(tipo: Tipo): Marca[][] {
  const g = grade()
  if (tipo === 'p') {
    elipse(g, 6.5, 5.5, 3.6, 4.4)
    ret(g, 5, 9, 8, 10)
    ret(g, 3, 11, 10, 12)
    ret(g, 5, 4, 5, 5, 'x')
    ret(g, 8, 4, 8, 5, 'x')
  } else if (tipo === 'r') {
    ret(g, 3, 4, 10, 10)
    ret(g, 3, 1, 4, 3)
    ret(g, 6, 1, 7, 3)
    ret(g, 9, 1, 10, 3)
    ret(g, 2, 11, 11, 12)
    ret(g, 6, 5, 7, 6, 'x')
    ret(g, 6, 8, 7, 9, 'x')
  } else if (tipo === 'b') {
    for (let y = 0; y <= 4; y++) ret(g, 6 - Math.floor(y / 2) - (y > 0 ? 0 : 0), y, 7 + Math.floor(y / 2), y)
    ret(g, 4, 5, 9, 10)
    ret(g, 2, 9, 3, 12)
    ret(g, 10, 9, 11, 12)
    ret(g, 4, 11, 9, 11)
    ret(g, 6, 6, 7, 7, 'x')
    ret(g, 6, 12, 7, 13, 'f')
  } else if (tipo === 'n') {
    ret(g, 5, 0, 6, 2)
    ret(g, 4, 2, 8, 3)
    ret(g, 3, 3, 8, 6)
    ret(g, 1, 5, 4, 7)
    ret(g, 4, 6, 9, 10)
    ret(g, 3, 11, 10, 12)
    ret(g, 5, 4, 5, 4, 'x')
  } else if (tipo === 'q') {
    ret(g, 3, 2, 3, 3)
    ret(g, 6, 0, 7, 3)
    ret(g, 10, 2, 10, 3)
    ret(g, 3, 3, 10, 3)
    elipse(g, 6.5, 7, 3.4, 3.4)
    ret(g, 0, 7, 13, 7, 'x')
    ret(g, 6, 10, 7, 11)
    ret(g, 4, 12, 9, 12)
  } else {
    ret(g, 6, 0, 7, 3)
    ret(g, 5, 1, 8, 1)
    elipse(g, 6.5, 7, 3.6, 3.6)
    for (const [x, y] of [[0, 7], [13, 7], [2, 2], [11, 2], [2, 12], [11, 12]] as const) ret(g, x, y, x, y, 'x')
    ret(g, 5, 6, 5, 7, 'x')
    ret(g, 8, 6, 8, 7, 'x')
    ret(g, 6, 10, 7, 11)
    ret(g, 4, 12, 9, 12)
  }
  return g
}

export function pecaPixels(tipo: Tipo, cor: Cor): PixelsDaPeca {
  const pal = PALETAS[cor]
  const f = forma(tipo)
  const out: PixelsDaPeca = f.map((linha, y) =>
    linha.map((m, x) => {
      if (m === '.') return null
      if (m === 'x') return pal.x
      if (m === 'f') return '#ff9a3c'
      return x <= 4 && y <= 8 ? pal.l : x >= 9 ? pal.s : pal.o
    }),
  )
  // contorno
  const pintado = (x: number, y: number) => Boolean(out[y]?.[x]) && out[y]?.[x] !== CONTORNO
  const marcas: Array<[number, number]> = []
  for (let y = 0; y < LADO_PECA; y++) for (let x = 0; x < LADO_PECA; x++) if (!out[y]?.[x] && (pintado(x, y - 1) || pintado(x, y + 1) || pintado(x - 1, y) || pintado(x + 1, y))) marcas.push([x, y])
  for (const [x, y] of marcas) (out[y] as (string | null)[])[x] = CONTORNO
  return out
}

export function pecaRetangulos(tipo: Tipo, cor: Cor): Array<{ x: number; y: number; w: number; cor: string }> {
  const g = pecaPixels(tipo, cor)
  const out: Array<{ x: number; y: number; w: number; cor: string }> = []
  g.forEach((linha, y) => {
    let x = 0
    while (x < linha.length) {
      const c = linha[x]
      if (!c) {
        x++
        continue
      }
      let w = 1
      while (linha[x + w] === c) w++
      out.push({ x, y, w, cor: c })
      x += w
    }
  })
  return out
}
