// Cena da Forca do código na arte Super 16-bit (480×270): fundo, estação, astronauta,
// cabo com elos, HUD de oxigênio e caixa da palavra. Desenhada por código sobre as folhas
// de public/sprites/forca/.
import { ALTURA, carregarSprite, gerarEstrelas, LARGURA, pintarEstrelas, prepararPixelado, ret, type Contexto } from '../canvas'
import { moldura, barraSegmentada } from '../hudPixel'
import { halo } from '../iluminacao'
import { PoolDeParticulas, tremor } from '../particulas'
import { TOKENS } from '../paleta'

export interface ArteDaForca {
  fundo: HTMLImageElement | null
  estacao: HTMLImageElement | null
  astronauta: HTMLImageElement | null
}

const BASE = `${import.meta.env.BASE_URL}sprites/forca/`

/** Carrega as três folhas da Forca (nebulosa, estação e astronauta), uma vez só. */
export async function carregarArteDaForca(): Promise<ArteDaForca> {
  const [fundo, estacao, astronauta] = await Promise.all([carregarSprite(`${BASE}nebulosa.png`), carregarSprite(`${BASE}estacao.png`), carregarSprite(`${BASE}astronauta.png`)])
  return { fundo, estacao, astronauta }
}

export interface EstadoDaCenaDaForca {
  erros: number
  /** Letras da palavra: a letra ou null se escondida. */
  mascara: (string | null)[]
  palavraNumero: number
  pontos: number
  tempo: number
  /** Intensidade do tremor de tela (0 = nenhum), em pixels. */
  tremor?: number
  /** 0 a 1: brilho verde de acerto na caixa da palavra. */
  brilhoDeAcerto?: number
}

const ESTRELAS = gerarEstrelas(11, 110)
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]

/** Disco com sombreado em pontos (dithering ordenado) e luz vinda do alto à esquerda. */
function esfera(ctx: Contexto, cx: number, cy: number, r: number, tons: readonly string[]) {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r) continue
      const d = (x * 0.55 + y * 0.45) / r // -1 (luz) a 1 (sombra)
      const nivel = (d + 1) / 2
      const limiar = ((BAYER[(y + r) & 3] as number[])[(x + r) & 3] as number) / 16
      const idx = Math.max(0, Math.min(tons.length - 1, Math.floor((1 - nivel) * (tons.length - 1) + limiar)))
      ret(ctx, cx + x, cy + y, 1, 1, tons[idx] as string)
    }
  }
}

function planeta(ctx: Contexto) {
  const cx = 372
  const cy = 74
  const tons = ['#ffd9a0', '#f4b36a', '#e0904c', '#b8683a', '#80422f']
  // anel de trás
  for (let a = Math.PI; a < Math.PI * 2; a += 0.01) ret(ctx, cx + Math.cos(a) * 92, cy + Math.sin(a) * 18 + 8, 2, 2, '#b8a0f0')
  esfera(ctx, cx, cy, 46, tons)
  // faixas
  for (let i = 0; i < 6; i++) {
    const y = cy - 32 + i * 11
    for (let x = -40; x < 40; x += 2) if (Math.hypot(x, y - cy) < 44 && (x + i) % 6 === 0) ret(ctx, cx + x, y, 2, 1, '#c98650')
  }
  // anel da frente
  for (let a = 0; a < Math.PI; a += 0.01) {
    ret(ctx, cx + Math.cos(a) * 92, cy + Math.sin(a) * 18 + 8, 2, 2, '#e6d8ff')
    ret(ctx, cx + Math.cos(a) * 82, cy + Math.sin(a) * 16 + 8, 2, 1, '#b8a0f0')
  }
}

function lua(ctx: Contexto) {
  esfera(ctx, 228, 44, 18, ['#ffffff', '#dcdff5', '#b4b9de', '#8a90bd', '#5d6290'])
  for (const [x, y, r] of [[220, 40, 3], [232, 50, 4], [236, 38, 2]] as const) esfera(ctx, x, y, r, ['#8a90bd', '#6b709e', '#5d6290'])
}

function cabo(ctx: Contexto, de: [number, number], para: [number, number], erros: number, t: number, particulas: PoolDeParticulas) {
  const elos = 6
  for (let i = 0; i < elos; i++) {
    const a0 = i / elos
    const a1 = (i + 1) / elos
    const quebrado = i >= elos - erros
    const x0 = de[0] + (para[0] - de[0]) * a0
    const y0 = de[1] + (para[1] - de[1]) * a0 + Math.sin(a0 * Math.PI) * 6
    const x1 = de[0] + (para[0] - de[0]) * a1
    const y1 = de[1] + (para[1] - de[1]) * a1 + Math.sin(a1 * Math.PI) * 6
    const passos = 12
    for (let k = 0; k < passos; k++) {
      const f = k / passos
      const px = x0 + (x1 - x0) * f
      const py = y0 + (y1 - y0) * f
      if (quebrado && k > 3 && k < 9) continue
      ret(ctx, px - 1, py - 1, 4, 4, TOKENS.contorno)
      ret(ctx, px, py, 3, 2, quebrado ? '#c98650' : (i % 2 ? '#a5f3fc' : TOKENS.ciano))
    }
    if (quebrado && Math.floor(t * 6 + i) % 3 === 0) particulas.emitir((x0 + x1) / 2, (y0 + y1) / 2, 1, ['#ff8a3c', '#ffd479', '#a5f3fc'], { velocidade: 26, vida: 0.4, gravidade: 0 })
  }
}

const ACENTOS: Record<string, readonly string[]> = {
  '\u0303': ['.XX..X', 'X..XX.'], // til
  '\u0301': ['..X', '.X.', 'X..'], // agudo
  '\u0302': ['.X.', 'X.X'], // circunflexo
}

/** Desenha uma letra centrada num espaço: a base em fonte pixel e o acento em pixels, sem depender da fonte. */
function letraComAcento(ctx: Contexto, letra: string, cx: number, base: number, cor: string) {
  const [b, marca] = letra.normalize('NFD')
  ctx.fillStyle = cor
  ctx.font = '16px "Press Start 2P", monospace'
  ctx.textBaseline = 'top'
  const w = ctx.measureText(b as string).width
  ctx.fillText(b as string, Math.round(cx - w / 2), base)
  const forma = marca ? ACENTOS[marca] : undefined
  if (!forma) return
  const larg = (forma[0] as string).length * 2
  forma.forEach((linha, j) => {
    ;[...linha].forEach((c, k) => {
      if (c === 'X') ret(ctx, cx - larg / 2 + k * 2, base - 9 + j * 2, 2, 2, cor)
    })
  })
}

export function desenharCenaDaForca(ctx: Contexto, e: EstadoDaCenaDaForca, particulas: PoolDeParticulas, arte: ArteDaForca) {
  prepararPixelado(ctx)
  const t = e.tempo
  ctx.save()
  const sacudida = tremor(e.tremor ?? 0, t)
  ctx.translate(sacudida.x, sacudida.y)
  ret(ctx, -4, -4, LARGURA + 8, ALTURA + 8, TOKENS.espaco)
  if (arte.fundo) ctx.drawImage(arte.fundo, 0, 0, LARGURA, ALTURA)
  pintarEstrelas(ctx, ESTRELAS.filter((est) => est.camada === 2), t)
  lua(ctx)
  planeta(ctx)

  // estação à esquerda, cortada pela borda
  const ex = -2
  const ey = 104
  if (arte.estacao) ctx.drawImage(arte.estacao, ex, ey)
  const pulsa = Math.floor(t * 3) % 2 === 0
  if (pulsa) halo(ctx, ex + 107, ey + 8, 26, '255,77,109', 3, 0.1)
  halo(ctx, ex + 64, ey + 52, 60, '255,200,90', 3, 0.06)

  // astronauta flutuando e cabo preso à escotilha
  const ax = 280
  const ay = 100 + Math.round(Math.sin(t * 2) * 2)
  cabo(ctx, [ex + 85, ey + 74], [ax + 8, ay + 42], e.erros, t, particulas)
  halo(ctx, ax + 28, ay + 36, 50, '165,243,252', 4, 0.1)
  if (arte.astronauta) ctx.drawImage(arte.astronauta, ax, ay)
  for (let i = 0; i < 3; i++) {
    const by = ay + 18 - ((t * 14 + i * 9) % 30)
    ret(ctx, ax + 4 + i * 4, by, 2, 2, '#a5f3fc')
  }
  particulas.desenhar(ctx)

  // HUD de oxigênio
  moldura(ctx, 8, 8, 168, 48)
  ctx.textBaseline = 'top'
  ctx.fillStyle = TOKENS.cianoClaro
  ctx.font = '8px "Orbita Pixel Acentos", "Press Start 2P", monospace'
  ctx.fillText('OXIGÊNIO', 20, 17)
  barraSegmentada(ctx, 20, 31, 6, 6 - e.erros)
  ctx.fillStyle = '#f0a070'
  ctx.font = '6px "Orbita Pixel Acentos", "Press Start 2P", monospace'
  ctx.fillText(`${e.erros} ERROS · ELOS SE ROMPEM`, 20, 45)

  // caixa da palavra: cada letra num espaço fixo, bem acima do traço
  const bw = 312
  const bx = LARGURA - bw - 8
  const by = 196
  moldura(ctx, bx, by, bw, 70, (e.brilhoDeAcerto ?? 0) > 0 ? { borda: '#34d399', rebite: '#a7f3d0' } : {})
  ctx.font = '7px "Press Start 2P", monospace'
  ctx.fillStyle = TOKENS.textoSuave
  ctx.fillText(`PALAVRA ${e.palavraNumero}/5`, bx + 14, by + 10)
  ctx.fillStyle = TOKENS.estrela
  ctx.textAlign = 'right'
  ctx.fillText(`${e.pontos} PTS`, bx + bw - 14, by + 10)
  ctx.textAlign = 'left'
  const n = e.mascara.length
  const espaco = Math.min(44, (bw - 32) / n)
  const x0 = bx + (bw - espaco * n) / 2
  e.mascara.forEach((m, i) => {
    const cx = Math.round(x0 + i * espaco + espaco / 2)
    if (m) letraComAcento(ctx, m, cx, by + 30, '#ffffff')
    ret(ctx, cx - 13, by + 54, 26, 3, i % 2 ? TOKENS.estrela : TOKENS.ciano)
  })
  ctx.restore()
}
