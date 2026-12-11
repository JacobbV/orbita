// Impostor na nave: visão de cima em 480×270, metal com painéis, paredes com borda clara,
// consoles de tarefa que brilham, infecção verde com halo e escuro ao redor de quem joga.
// Lê o estado de lib/impostor.ts e não mexe em movimento, colisão nem regras.
//
// O mapa do jogo tem 480×300 passos; aqui o mundo é 2,25× maior (1080×675 pixels) e a câmera
// de 480×270 segue o jogador. O cenário que não muda (chão, paredes, nomes) é desenhado uma vez
// numa camada fora da tela; a cada quadro só se copia o pedaço visível, o que poupa o celular.
import { miniBonecoPixels, type CoresMini } from '../../../arte/escola-boneco'
import { ALTURA, CORREDORES, LARGURA, SALAS, salaPorId, TOTAL_TAREFAS, type Estado, type Retangulo } from '../../impostor'
import { criarCamada, desenharPixels, prepararPixelado, ret, type Contexto } from '../canvas'
import { halo, sombraDeContato } from '../iluminacao'
import { TOKENS } from '../paleta'
import { CONSOLE, INFECCAO, PALETAS, spriteDaGrade, type Grade } from './spritesPixelwright'

export const TELA_L = 480
export const TELA_A = 270
const K = 2.25
export const MUNDO_L = Math.round(LARGURA * K)
export const MUNDO_A = Math.round(ALTURA * K)
const r = (n: number) => Math.round(n * K)

type Pixels = (string | null)[][]

function deitado(p: Pixels): Pixels {
  const h = p.length
  const w = p[0]?.length ?? 0
  return Array.from({ length: w }, (_, i) => Array.from({ length: h }, (_, j) => (p[h - 1 - j] as (string | null)[])[i] ?? null))
}

function dirDe(vx: number, vy: number) {
  if (Math.abs(vx) > Math.abs(vy)) return vx > 0 ? ('direita' as const) : ('esquerda' as const)
  return vy < 0 ? ('cima' as const) : ('baixo' as const)
}

const SEM_ACENTO = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()

function geo(a: Retangulo) {
  return { x: r(a.x), y: r(a.y), w: r(a.w), h: r(a.h) }
}

/** Posição da câmera (canto de cima à esquerda) para um ponto do mapa do jogo. */
export function camera(x: number, y: number): { cx: number; cy: number } {
  return {
    cx: Math.max(0, Math.min(MUNDO_L - TELA_L, r(x) - TELA_L / 2)),
    cy: Math.max(0, Math.min(MUNDO_A - TELA_A, r(y) - TELA_A / 2)),
  }
}

function piso(ctx: Contexto, a: Retangulo) {
  const { x, y, w, h } = geo(a)
  ret(ctx, x, y, w, h, '#2e3450')
  for (let ix = 0; ix < w; ix += 12)
    for (let iy = 0; iy < h; iy += 12) {
      if (((ix + iy) / 12) % 2 === 0) ret(ctx, x + ix, y + iy, Math.min(12, w - ix), Math.min(12, h - iy), '#343b58')
      ret(ctx, x + ix, y + iy, Math.min(12, w - ix), 1, '#252a44')
      ret(ctx, x + ix, y + iy, 1, Math.min(12, h - iy), '#252a44')
    }
}

function paredes(ctx: Contexto) {
  for (const s of SALAS) {
    const { x, y, w, h } = geo(s.area)
    // parede de cima (face mais alta), com contorno
    ret(ctx, x - 3, y - 8, w + 6, 8, '#4a5278')
    ret(ctx, x - 3, y - 8, w + 6, 2, '#6c76a6')
    ret(ctx, x - 3, y - 1, w + 6, 1, TOKENS.contorno)
    ret(ctx, x - 3, y - 9, w + 6, 1, TOKENS.contorno)
    ret(ctx, x - 3, y - 8, 3, h + 9, '#3a4166')
    ret(ctx, x + w, y - 8, 3, h + 9, '#3a4166')
    ret(ctx, x - 4, y - 9, 1, h + 10, TOKENS.contorno)
    ret(ctx, x + w + 3, y - 9, 1, h + 10, TOKENS.contorno)
    ret(ctx, x - 3, y + h, w + 6, 3, '#3a4166')
    ret(ctx, x - 3, y + h + 3, w + 6, 1, TOKENS.contorno)
    // sombra interna ao pé da parede de cima
    ret(ctx, x, y, w, 3, 'rgba(27,21,48,0.35)')
  }
}

function nomes(ctx: Contexto) {
  ctx.font = '6px "Press Start 2P", monospace'
  ctx.textBaseline = 'top'
  for (const s of SALAS) {
    const x = r(s.area.x)
    const y = r(s.area.y)
    ctx.fillStyle = '#0f1330'
    ctx.fillText(SEM_ACENTO(s.nome), x + 6, y - 6)
    ctx.fillStyle = '#c3c9ee'
    ctx.fillText(SEM_ACENTO(s.nome), x + 5, y - 7)
  }
}

let cenario: HTMLCanvasElement | null = null
let fonteProntaNoCenario = false

/** Chão, paredes e nomes do mapa inteiro, desenhados uma vez só (refeitos quando a fonte pixel chega). */
function camadaDoCenario(): HTMLCanvasElement {
  const fontePronta = typeof document !== 'undefined' && document.fonts?.check?.('6px "Press Start 2P"') === true
  if (cenario && (fonteProntaNoCenario || !fontePronta)) return cenario
  const { canvas, ctx } = criarCamada(MUNDO_L, MUNDO_A)
  for (const s of SALAS) piso(ctx, s.area)
  paredes(ctx)
  // corredores por cima das paredes, para as portas ficarem abertas
  for (const a of CORREDORES) {
    piso(ctx, a)
    const g = geo(a)
    if (a.w > a.h) {
      ret(ctx, g.x, g.y - 1, g.w, 1, TOKENS.contorno)
      ret(ctx, g.x, g.y + g.h, g.w, 1, TOKENS.contorno)
    } else {
      ret(ctx, g.x - 1, g.y, 1, g.h, TOKENS.contorno)
      ret(ctx, g.x + g.w, g.y, 1, g.h, TOKENS.contorno)
    }
  }
  nomes(ctx)
  cenario = canvas
  fonteProntaNoCenario = fontePronta
  return canvas
}

/** Está dentro da tela (com folga)? Evita desenhar o que a câmera não vê. */
function visivel(x: number, y: number, cx: number, cy: number, folga = 60) {
  return x > cx - folga && x < cx + TELA_L + folga && y > cy - folga && y < cy + TELA_A + folga
}

function infeccao(ctx: Contexto, t: number, cx: number, cy: number) {
  const sprite = spriteDaGrade(INFECCAO, PALETAS.nave)
  for (const s of SALAS) {
    const ox = r(s.area.x + 6 + ((s.id.length * 13) % 30))
    const oy = r(s.area.y + s.area.h - 12)
    if (!visivel(ox, oy, cx, cy)) continue
    halo(ctx, ox + 16, oy + 4, 30, '80,220,110', 3, 0.12)
    ctx.drawImage(sprite, ox, oy - 8, sprite.width * 2, sprite.height * 2)
    if (Math.floor(t * 2 + ox) % 3 === 0) ret(ctx, ox + 22, oy + 2, 2, 2, '#a7f3d0')
  }
}

function consoles(ctx: Contexto, e: Estado, cx: number, cy: number) {
  for (const tf of e.tarefas) {
    const p = salaPorId(tf.sala).tarefa
    const x = r(p.x)
    const y = r(p.y)
    if (!visivel(x, y, cx, cy)) continue
    const pisca = Math.floor(e.tempo * 3) % 2 === 0
    const sprite = spriteDaGrade(CONSOLE[tf.feita ? 2 : pisca ? 0 : 1] as Grade, PALETAS.nave)
    sombraDeContato(ctx, x, y + 14, 36)
    ctx.drawImage(sprite, x - sprite.width, y - sprite.height + 8, sprite.width * 2, sprite.height * 2)
    if (!tf.feita) halo(ctx, x, y - 4, 26, '255,210,90', 3, 0.14)
  }
}

/** Minimapa no canto: salas, tarefas que faltam e onde você está (nunca os colegas). */
function minimapa(ctx: Contexto, e: Estado) {
  const esc = 0.2
  const l = Math.round(LARGURA * esc)
  const a = Math.round(ALTURA * esc)
  const x0 = TELA_L - l - 12
  const y0 = 6
  ret(ctx, x0 - 4, y0 - 2, l + 8, a + 6, 'rgba(10,8,30,0.85)')
  ret(ctx, x0 - 4, y0 - 2, l + 8, 1, '#8a90b8')
  ret(ctx, x0 - 4, y0 + a + 3, l + 8, 1, '#8a90b8')
  for (const area of [...SALAS.map((s) => s.area), ...CORREDORES]) ret(ctx, x0 + area.x * esc, y0 + area.y * esc, Math.max(1, area.w * esc), Math.max(1, area.h * esc), '#3a4166')
  const pisca = Math.floor(e.tempo * 3) % 2 === 0
  for (const tf of e.tarefas) {
    if (tf.feita) continue
    const p = salaPorId(tf.sala).tarefa
    ret(ctx, x0 + p.x * esc - 1, y0 + p.y * esc - 1, 3, 3, pisca ? '#ffd25a' : '#d8a028')
  }
  const eu = e.jogadores[0]!
  ret(ctx, x0 + eu.x * esc - 1, y0 + eu.y * esc - 1, 3, 3, '#ffffff')
}

export function desenharCenaDoImpostor(ctx: Contexto, e: Estado, meus: CoresMini, colegas: CoresMini[]) {
  prepararPixelado(ctx)
  ret(ctx, 0, 0, TELA_L, TELA_A, '#04040e')
  const eu = e.jogadores[0]!
  const { cx, cy } = camera(eu.x, eu.y)
  ctx.drawImage(camadaDoCenario(), cx, cy, TELA_L, TELA_A, 0, 0, TELA_L, TELA_A)
  ctx.save()
  ctx.translate(-cx, -cy)
  infeccao(ctx, e.tempo, cx, cy)
  consoles(ctx, e, cx, cy)

  for (const corpo of e.corpos) {
    if (!visivel(r(corpo.x), r(corpo.y), cx, cy)) continue
    const cores = corpo.de === 0 ? meus : (colegas[corpo.de - 1] as CoresMini)
    const sprite = deitado(miniBonecoPixels(cores, 'baixo', 0))
    sombraDeContato(ctx, r(corpo.x), r(corpo.y) + 14, 30)
    desenharPixels(ctx, sprite, r(corpo.x) - sprite[0]!.length, r(corpo.y) - sprite.length, 2)
    ret(ctx, r(corpo.x) - 3, r(corpo.y) + 10, 6, 4, '#d23c3c')
    halo(ctx, r(corpo.x), r(corpo.y) + 10, 18, '210,60,60', 3, 0.14)
  }

  const ordem = e.jogadores.map((j, i) => ({ j, i })).filter(({ j }) => j.vivo && visivel(r(j.x), r(j.y), cx, cy)).sort((a, b) => a.j.y - b.j.y)
  for (const { j, i } of ordem) {
    const mexendo = Math.abs(j.vx) + Math.abs(j.vy) > 0.2
    const quadro = mexendo ? ((Math.floor(e.tempo * 8) % 2) + 1 as 1 | 2) : 0
    const cores = i === 0 ? meus : (colegas[i - 1] as CoresMini)
    const x = r(j.x)
    const y = r(j.y)
    sombraDeContato(ctx, x, y + 12, 22)
    const sprite = miniBonecoPixels(cores, dirDe(j.vx, j.vy), quadro)
    desenharPixels(ctx, sprite, x - sprite[0]!.length, y - sprite.length * 2 + 14, 2)
    if (i === 0) {
      ret(ctx, x - 3, y - 38, 7, 2, '#ffffff')
      ret(ctx, x - 1, y - 36, 3, 2, '#ffffff')
    }
  }

  ctx.restore()

  // escuridão ao redor de quem joga
  const ex = r(eu.x) - cx
  const ey = r(eu.y) - cy
  const g = ctx.createRadialGradient(ex, ey, 70, ex, ey, 170)
  g.addColorStop(0, 'rgba(4,4,14,0)')
  g.addColorStop(1, 'rgba(4,4,14,0.93)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, TELA_L, TELA_A)

  // barra de tarefas chanfrada
  const feitas = e.tarefas.filter((t) => t.feita).length
  ret(ctx, 8, 6, 150, 20, 'rgba(10,8,30,0.92)')
  ret(ctx, 8, 6, 150, 1, '#8a90b8')
  ret(ctx, 8, 25, 150, 1, '#8a90b8')
  ret(ctx, 14, 12, 138, 8, '#1b1530')
  ret(ctx, 14, 12, Math.round((feitas / TOTAL_TAREFAS) * 138), 8, '#46c46a')
  ret(ctx, 14, 12, Math.round((feitas / TOTAL_TAREFAS) * 138), 2, '#a7f3d0')

  minimapa(ctx, e)
}
