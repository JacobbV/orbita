// Ferramentas de desenho e cores da Corrida Orbital.
import type { CorDoCarro } from '../../corrida'

export type G = CanvasRenderingContext2D
export type P = readonly [number, number]

export const CONTORNO = '#080a18'
/** Claro, médio, escuro e sombra de cada cor. */
export const CORES_DO_CARRO: Record<CorDoCarro, readonly [string, string, string, string]> = {
  ciano: ['#7de8f8', '#22d3ee', '#1493b8', '#0c5673'],
  plasma: ['#fbb6d9', '#f472b6', '#b83c83', '#6d1f52'],
  estrela: ['#fde68a', '#fbbf24', '#c27d0e', '#6f430a'],
  nebulosa: ['#d5c6ff', '#a78bfa', '#6d4fc9', '#3d2a80'],
  verde: ['#a7f3d0', '#34d399', '#178a63', '#0c4a3a'],
  branco: ['#ffffff', '#cfd4ea', '#8a91b8', '#4a5079'],
}

export function tela(w: number, h: number, pintar: (g: G) => void): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (g) pintar(g)
  return c
}

export function ret(g: G, cor: string, x: number, y: number, w: number, h: number) {
  g.fillStyle = cor
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

/** Polígono preenchido linha a linha, sem suavizar as bordas. */
export function poligono(g: G, cor: string, pontos: readonly P[]) {
  const ys = pontos.map((p) => p[1])
  g.fillStyle = cor
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
    const meio = y + 0.5
    const xs: number[] = []
    pontos.forEach(([x1, y1], i) => {
      const [x2, y2] = pontos[(i + 1) % pontos.length]!
      if (y1 <= meio !== y2 <= meio) xs.push(x1 + ((meio - y1) * (x2 - x1)) / (y2 - y1))
    })
    xs.sort((a, b) => a - b)
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const a = Math.round(xs[i]!)
      g.fillRect(a, y, Math.round(xs[i + 1]!) - a, 1)
    }
  }
}

export function linha(g: G, cor: string, x0: number, y0: number, x1: number, y1: number) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
  for (let i = 0; i <= n; i++) ret(g, cor, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 1, 1)
}

