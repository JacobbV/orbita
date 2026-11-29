// Constantes e utilitários de canvas para a arte em pixels (nova base 480×270).

export const LARGURA = 480
export const ALTURA = 270

export type Contexto = CanvasRenderingContext2D

/** Liga o modo pixel nítido: sem suavização. */
export function prepararPixelado(ctx: Contexto): Contexto {
  ctx.imageSmoothingEnabled = false
  return ctx
}

/** Camada fora da tela, para desenhar uma vez o que não muda (cenário). */
export function criarCamada(largura = LARGURA, altura = ALTURA): { canvas: HTMLCanvasElement; ctx: Contexto } {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  const ctx = prepararPixelado(canvas.getContext('2d') as Contexto)
  return { canvas, ctx }
}

/** Retângulo com coordenadas inteiras (pixel crisp). */
export function ret(ctx: Contexto, x: number, y: number, w: number, h: number, cor: string) {
  ctx.fillStyle = cor
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h))
}

/** Gerador pseudoaleatório determinístico (mulberry32). */
export function sorteioFixo(semente: number): () => number {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Estrela {
  x: number
  y: number
  camada: number
  brilho: number
}

/** Estrelas em camadas (parallax determinístico): camada 0 é a mais longe. */
export function gerarEstrelas(semente: number, quantidade = 90, camadas = 3): Estrela[] {
  const s = sorteioFixo(semente)
  return Array.from({ length: quantidade }, (_, i) => ({
    x: Math.floor(s() * LARGURA),
    y: Math.floor(s() * ALTURA),
    camada: i % camadas,
    brilho: s(),
  }))
}

/** Pinta as estrelas; `t` em segundos move cada camada em velocidade própria. */
export function pintarEstrelas(ctx: Contexto, estrelas: readonly Estrela[], t: number, cores: readonly string[] = ['#4a4f86', '#9ca3c7', '#e5e7f5']) {
  for (const e of estrelas) {
    const x = (((e.x - t * (2 + e.camada * 3)) % LARGURA) + LARGURA) % LARGURA
    const piscando = e.camada === 2 && Math.floor(t * 2 + e.brilho * 8) % 4 === 0
    ret(ctx, x, e.y, piscando ? 2 : 1, piscando ? 2 : 1, cores[e.camada] ?? '#ffffff')
  }
}

const cacheDeSprites = new Map<string, Promise<HTMLImageElement | null>>()

/** Carrega uma folha de sprites (public/sprites/*.png) uma só vez; null se falhar. */
export function carregarSprite(url: string): Promise<HTMLImageElement | null> {
  let p = cacheDeSprites.get(url)
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = url
    })
    cacheDeSprites.set(url, p)
  }
  return p
}

/** Desenha uma matriz de pixels (cor ou null) com escala inteira; `espelhar` vira da esquerda para a direita. */
export function desenharPixels(ctx: Contexto, pixels: ReadonlyArray<ReadonlyArray<string | null>>, x: number, y: number, escala = 1, espelhar = false) {
  pixels.forEach((linha, j) => {
    linha.forEach((cor, i) => {
      if (!cor) return
      const ii = espelhar ? linha.length - 1 - i : i
      ret(ctx, x + ii * escala, y + j * escala, escala, escala, cor)
    })
  })
}
