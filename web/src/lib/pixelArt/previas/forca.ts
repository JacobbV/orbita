// Prévia isolada da Forca do código na nova arte Super 16-bit (480×270).
// Não é usada pelo jogo no ar: serve para aprovar o visual antes da troca.
import { ALTURA, gerarEstrelas, LARGURA, pintarEstrelas, prepararPixelado, ret, sorteioFixo, type Contexto } from '../canvas'
import { moldura, barraSegmentada } from '../hudPixel'
import { halo } from '../iluminacao'
import { PoolDeParticulas } from '../particulas'
import { luz, rampa, sombra, TOKENS } from '../paleta'

export interface EstadoDaPreviaForca {
  erros: number
  /** Letras da palavra: a letra ou null se escondida. */
  mascara: (string | null)[]
  palavraNumero: number
  pontos: number
  tempo: number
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

function nebulosa(ctx: Contexto) {
  const s = sorteioFixo(7)
  // três camadas de nuvem, da mais escura (longe) à mais clara (perto), com tons em degraus pontilhados
  const camadas = [
    { topo: 120, esp: 70, tons: ['#150f3a', '#1f1650', '#2b1d6b'] },
    { topo: 140, esp: 60, tons: ['#2b1d6b', '#3b2a8f', '#4a2fa0'] },
    { topo: 160, esp: 48, tons: ['#4a2fa0', '#6d4fd6', '#8f74f0'] },
  ]
  camadas.forEach((c, k) => {
    for (let x = 0; x < LARGURA; x++) {
      const onda = Math.sin(x / 41 + k * 1.7) * 18 + Math.sin(x / 17 + k) * 6 + Math.sin(x / 83) * 10
      const topo = Math.round(c.topo + onda)
      for (let y = topo; y < topo + c.esp; y++) {
        const prof = (y - topo) / c.esp // 0 borda de cima (clara) a 1 (escura)
        const limiar = ((BAYER[y & 3] as number[])[x & 3] as number) / 16
        const i = Math.max(0, Math.min(c.tons.length - 1, Math.floor((1 - prof) * (c.tons.length - 0.4) + limiar - 0.3)))
        ret(ctx, x, y, 1, 1, c.tons[i] as string)
      }
      // borda superior iluminada
      ret(ctx, x, topo, 1, 1, k === 2 ? '#b9a6ff' : c.tons[c.tons.length - 1] as string)
    }
  })
  for (let i = 0; i < 70; i++) ret(ctx, 140 + s() * 300, 165 + s() * 60, 2 + s() * 4, 1, s() > 0.6 ? '#4cc9e6' : '#8f74f0')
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

function estacao(ctx: Contexto, t: number) {
  const cascos = rampa('#8a93b8', 5)
  // painéis solares
  for (let i = 0; i < 6; i++) {
    const x = 14 + i * 16
    ret(ctx, x, 84, 14, 50, '#1d3a8a')
    ret(ctx, x, 84, 14, 3, '#5b8dee')
    for (let j = 0; j < 4; j++) ret(ctx, x + 2, 90 + j * 11, 10, 1, '#12285e')
    ret(ctx, x + 1, 84, 1, 50, '#7fb0ff')
    ret(ctx, x + 6, 100 + (i % 3) * 6, 3, 1, '#d8faff')
  }
  ret(ctx, 0, 134, 126, 4, '#4a516f')
  // casco
  ret(ctx, 0, 138, 126, 62, cascos[2] as string)
  ret(ctx, 0, 138, 126, 4, cascos[4] as string)
  ret(ctx, 0, 196, 126, 4, cascos[0] as string)
  for (let x = 0; x < 126; x += 42) ret(ctx, x + 40, 142, 1, 54, cascos[1] as string)
  for (let x = 4; x < 126; x += 8) {
    ret(ctx, x, 144, 1, 1, cascos[4] as string)
    ret(ctx, x, 192, 1, 1, cascos[4] as string)
  }
  // janelas com brilho quente
  for (let i = 0; i < 5; i++) {
    const x = 8 + i * 17
    ret(ctx, x - 1, 154, 15, 17, TOKENS.contorno)
    ret(ctx, x, 155, 13, 15, '#ffcf6b')
    ret(ctx, x, 155, 13, 5, '#fff1a8')
    ret(ctx, x + 2, 163, 9, 1, '#e0a23c')
    ret(ctx, x + 1, 156, 1, 13, '#ffffff')
  }
  // alerta pulsante
  const pulsa = Math.floor(t * 3) % 2 === 0
  ret(ctx, 100, 150, 12, 12, TOKENS.contorno)
  ret(ctx, 101, 151, 10, 10, pulsa ? '#ff4d6d' : '#b22a47')
  ret(ctx, 102, 152, 3, 3, '#ffc2cf')
  if (pulsa) halo(ctx, 106, 156, 22, '255,77,109', 3, 0.1)
  // porta do cabo
  ret(ctx, 94, 170, 28, 30, TOKENS.contorno)
  ret(ctx, 97, 173, 22, 27, '#0b0e1f')
  ret(ctx, 97, 173, 22, 2, '#2a3160')
}

/** Astronauta 24×32 desenhado por partes, com as cores do Hangar no visor/painel. */
function astronauta(ctx: Contexto, x: number, y: number, t: number, cores = { visor: '#ffcf6b', painel: TOKENS.ciano }) {
  const traje = rampa('#e8ecff', 5)
  const flutua = Math.round(Math.sin(t * 2) * 2)
  const oy = y + flutua
  const p = (dx: number, dy: number, w: number, h: number, c: string) => ret(ctx, x + dx, oy + dy, w, h, c)
  // mochila
  p(-4, 8, 6, 14, TOKENS.contorno)
  p(-3, 9, 4, 12, '#9aa3cf')
  p(-2, 18, 2, 3, '#ff8a3c')
  p(-2, 21, 2, Math.floor(2 + (t * 10) % 3), '#ffd479')
  // pernas
  p(5, 22, 6, 9, TOKENS.contorno)
  p(6, 22, 4, 8, traje[3] as string)
  p(13, 22, 6, 8, TOKENS.contorno)
  p(14, 22, 4, 7, traje[2] as string)
  p(5, 29, 7, 3, TOKENS.contorno)
  p(6, 29, 5, 2, '#6b709e')
  // tronco
  p(4, 10, 16, 14, TOKENS.contorno)
  p(5, 11, 14, 12, traje[3] as string)
  p(5, 11, 14, 3, traje[4] as string)
  p(5, 20, 14, 3, traje[1] as string)
  p(9, 14, 6, 5, TOKENS.contorno)
  p(10, 15, 4, 3, cores.painel)
  p(10, 15, 4, 1, '#d8faff')
  // braço de trás e braço acenando
  p(17, 12, 7, 5, TOKENS.contorno)
  p(18, 13, 5, 3, traje[2] as string)
  p(0, 12, 6, 5, TOKENS.contorno)
  p(1, 13, 4, 3, traje[1] as string)
  // capacete
  p(3, 0, 18, 12, TOKENS.contorno)
  p(4, 1, 16, 10, traje[4] as string)
  p(6, 3, 12, 7, TOKENS.contorno)
  p(7, 4, 10, 5, cores.visor)
  p(7, 4, 10, 2, luz(cores.visor, 0.5))
  p(8, 5, 2, 1, '#ffffff')
  p(16, 7, 1, 1, sombra(cores.visor, 0.4))
}

function cabo(ctx: Contexto, de: [number, number], para: [number, number], erros: number, t: number, particulas: PoolDeParticulas) {
  const elos = 6
  for (let i = 0; i < elos; i++) {
    const a0 = i / elos
    const a1 = (i + 1) / elos
    const quebrado = i >= elos - erros
    const x0 = de[0] + (para[0] - de[0]) * a0
    const y0 = de[1] + (para[1] - de[1]) * a0 + Math.sin(a0 * Math.PI) * 10
    const x1 = de[0] + (para[0] - de[0]) * a1
    const y1 = de[1] + (para[1] - de[1]) * a1 + Math.sin(a1 * Math.PI) * 10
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

export function desenharPreviaDaForca(ctx: Contexto, e: EstadoDaPreviaForca, particulas: PoolDeParticulas) {
  prepararPixelado(ctx)
  const t = e.tempo
  ret(ctx, 0, 0, LARGURA, ALTURA, TOKENS.espaco)
  // gradiente em faixas no fundo
  for (let y = 0; y < ALTURA; y += 6) ret(ctx, 0, y, LARGURA, 6, y < 120 ? '#0e1230' : '#0b0e1f')
  pintarEstrelas(ctx, ESTRELAS, t)
  for (const [x, y] of [[150, 40], [260, 22], [430, 150], [40, 150], [210, 120]] as const) {
    ret(ctx, x - 3, y, 7, 1, '#e5e7f5')
    ret(ctx, x, y - 3, 1, 7, '#e5e7f5')
    ret(ctx, x - 1, y - 1, 3, 3, '#ffffff')
  }
  nebulosa(ctx)
  lua(ctx)
  planeta(ctx)
  halo(ctx, 292, 175, 54, '60,200,230', 4, 0.12)
  estacao(ctx, t)
  const ax = 262
  const ay = 112
  cabo(ctx, [112, 190], [ax + 6, ay + 52], e.erros, t, particulas)
  halo(ctx, ax + 24, ay + 32, 46, '165,243,252', 4, 0.1)
  ctx.save()
  ctx.scale(2, 2)
  astronauta(ctx, ax / 2, ay / 2, t)
  ctx.restore()
  // bolhas de oxigênio
  for (let i = 0; i < 3; i++) {
    const by = ay + 8 - ((t * 14 + i * 9) % 30)
    ret(ctx, ax + 54 + i * 4, by, 2, 2, '#a5f3fc')
  }
  particulas.desenhar(ctx)

  // HUD de oxigênio
  moldura(ctx, 8, 8, 168, 48)
  ctx.fillStyle = TOKENS.cianoClaro
  ctx.font = '8px "Press Start 2P", monospace'
  ctx.textBaseline = 'top'
  ctx.fillText('OXIGÊNIO', 20, 17)
  barraSegmentada(ctx, 20, 31, 6, 6 - e.erros)
  ctx.fillStyle = '#f0a070'
  ctx.font = '6px "Press Start 2P", monospace'
  ctx.fillText(`${e.erros} ERROS · ELOS SE ROMPEM`, 20, 45)

  // caixa da palavra: letras ACIMA dos traços
  const bw = 320
  const bx = Math.floor((LARGURA - bw) / 2)
  const by = 198
  moldura(ctx, bx, by, bw, 66)
  ctx.font = '7px "Press Start 2P", monospace'
  ctx.fillStyle = TOKENS.textoSuave
  ctx.fillText(`PALAVRA ${e.palavraNumero}/5`, bx + 14, by + 12)
  ctx.fillStyle = TOKENS.estrela
  ctx.textAlign = 'right'
  ctx.fillText(`${e.pontos} PTS`, bx + bw - 14, by + 12)
  ctx.textAlign = 'left'
  const n = e.mascara.length
  const passo = Math.min(40, (bw - 40) / n)
  const x0 = bx + (bw - passo * n) / 2
  e.mascara.forEach((m, i) => {
    const lx = x0 + i * passo
    if (m) {
      ctx.fillStyle = '#ffffff'
      ctx.font = '16px "Orbita Pixel Acentos", "Press Start 2P", monospace'
      ctx.fillText(m, lx + (passo - 28) / 2 + 4, by + 28)
    }
    ret(ctx, lx + 3, by + 52, passo - 8, 3, i % 2 ? TOKENS.estrela : TOKENS.ciano)
  })
}
