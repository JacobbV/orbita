// =============================================================================
// Figuras dos jogos da escola virtual: planetas e monstros em pixel art 16×16.
// Arte original, todos os direitos reservados (veja LICENCA-ARTE.md).
// São 36 figuras diferentes (18 planetas e 18 monstros), desenhadas por código.
// =============================================================================

export const LADO_FIGURA = 16
export const TOTAL_DE_FIGURAS = 36
export type PixelsDaFigura = (string | null)[][]

// [cor, sombra, luz]
const PALETAS: ReadonlyArray<readonly [string, string, string]> = [
  ['#5ac878', '#328c5a', '#aaf0aa'],
  ['#e67838', '#aa4628', '#ffbe78'],
  ['#78beff', '#3c78c8', '#d2f0ff'],
  ['#c86ee6', '#8238aa', '#ebb4fa'],
  ['#f0d25a', '#be9628', '#fff0a0'],
  ['#8a8ab4', '#4a4a7a', '#c4c4e0'],
]
const OLHO = '#ffffff'
const PUPILA = '#140a28'
const ANEL = '#fff0ff'

function vazia(): PixelsDaFigura {
  return Array.from({ length: LADO_FIGURA }, () => new Array<string | null>(LADO_FIGURA).fill(null))
}

function planeta(paleta: number, detalhe: number): PixelsDaFigura {
  const [cor, sombra, luz] = PALETAS[paleta % PALETAS.length] as readonly [string, string, string]
  const g = vazia()
  const c = 7.5
  for (let y = 0; y < LADO_FIGURA; y++) {
    for (let x = 0; x < LADO_FIGURA; x++) {
      const dx = x - c
      const dy = y - c
      if (dx * dx + dy * dy > 6.4 * 6.4) continue
      const t = (dx * 0.6 + dy * 0.8) / 6.4
      const l = (-dx * 0.5 - dy * 0.7) / 6.4
      ;(g[y] as (string | null)[])[x] = l > 0.55 ? luz : t > 0.35 ? sombra : cor
    }
  }
  const pinta = (x: number, y: number, cc: string) => {
    if (g[y]?.[x]) (g[y] as (string | null)[])[x] = cc
  }
  if (detalhe === 0) {
    for (const [x, y] of [[5, 6], [6, 6], [9, 9], [10, 9], [7, 11]] as const) pinta(x, y, sombra)
  } else if (detalhe === 1) {
    for (let x = 3; x < 13; x++) {
      pinta(x, 6, luz)
      pinta(x, 10, sombra)
    }
  } else {
    // anel: a parte de trás só aparece fora do planeta, a da frente passa por cima
    for (let x = 0; x < LADO_FIGURA; x++) {
      const k = 1 - ((x - c) / 7.8) ** 2
      if (k <= 0) continue
      const dy = 2.6 * Math.sqrt(k)
      const frente = Math.round(c + dy)
      const tras = Math.round(c - dy)
      ;(g[frente] as (string | null)[])[x] = ANEL
      if (Math.hypot(x - c, tras - c) > 6.4) (g[tras] as (string | null)[])[x] = ANEL
    }
  }
  return g
}

function monstro(paleta: number, olhos: number): PixelsDaFigura {
  const [cor, sombra] = PALETAS[paleta % PALETAS.length] as readonly [string, string, string]
  const g = vazia()
  const pinta = (x: number, y: number, cc: string) => {
    if (x >= 0 && x < LADO_FIGURA && y >= 0 && y < LADO_FIGURA) (g[y] as (string | null)[])[x] = cc
  }
  // corpo em cúpula
  for (let y = 1; y <= 9; y++) {
    for (let x = 0; x < LADO_FIGURA; x++) {
      const dx = (x - 7.5) / 7
      const dy = (y - 6) / 5
      if (dx * dx + dy * dy <= 1) pinta(x, y, y > 7 ? sombra : cor)
    }
  }
  // tentáculos ondulados
  for (const [x0, fase] of [[2, 0], [5, 1], [9, 2], [12, 3]] as const) {
    for (let t = 0; t < 6; t++) pinta(x0 + (((t + fase) >> 1) % 2), 10 + t, t % 2 ? cor : sombra)
  }
  const posicoes: [number, number][][] = [
    [[7, 4]],
    [[5, 4], [10, 4]],
    [[4, 5], [7, 3], [11, 5]],
  ]
  for (const [ox, oy] of posicoes[olhos % 3] as [number, number][]) {
    pinta(ox, oy, OLHO)
    pinta(ox + 1, oy, OLHO)
    pinta(ox, oy + 1, OLHO)
    pinta(ox + 1, oy + 1, PUPILA)
  }
  return g
}

/** Figura de 0 a 35: as 18 primeiras são planetas, as outras monstros. */
export function figuraPixels(id: number): PixelsDaFigura {
  const n = ((id % TOTAL_DE_FIGURAS) + TOTAL_DE_FIGURAS) % TOTAL_DE_FIGURAS
  return n < 18 ? planeta(n % 6, Math.floor(n / 6)) : monstro((n - 18) % 6, Math.floor((n - 18) / 6))
}

/** Retângulos do SVG (junta pixels vizinhos da mesma cor em cada linha). */
export function figuraRetangulos(id: number): Array<{ x: number; y: number; w: number; cor: string }> {
  const g = figuraPixels(id)
  const out: Array<{ x: number; y: number; w: number; cor: string }> = []
  g.forEach((linha, y) => {
    let x = 0
    while (x < linha.length) {
      const cor = linha[x]
      if (!cor) {
        x++
        continue
      }
      let w = 1
      while (linha[x + w] === cor) w++
      out.push({ x, y, w, cor })
      x += w
    }
  })
  return out
}
