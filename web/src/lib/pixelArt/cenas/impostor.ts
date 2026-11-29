// Impostor na nave (prévia): visão de cima em 480×270, metal com painéis, paredes com borda clara,
// consoles de tarefa que brilham, infecção verde com halo e escuro ao redor de quem joga.
// Lê o estado de lib/impostor.ts e não mexe em movimento, colisão nem regras.
import { miniBonecoPixels, type CoresMini } from '../../../arte/escola-boneco'
import { AREAS_ANDAVEIS, SALAS, TOTAL_TAREFAS, type Estado, type Retangulo } from '../../impostor'
import { desenharPixels, prepararPixelado, ret, type Contexto } from '../canvas'
import { halo, sombraDeContato } from '../iluminacao'
import { TOKENS } from '../paleta'

// O jogo usa um mapa de 320×180; aqui o mundo é 2,25× maior (720×405) e a câmera de 480×270 segue o jogador.
// Os corredores ficam mais largos que a escala pura, sempre em volta do eixo por onde os tripulantes andam.
const K = 2.25
const MUNDO_L = 720
const MUNDO_A = 405
const CORREDOR_MIN = 46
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

/** Retângulo no mundo; corredores ganham largura mínima, centrados no mesmo eixo. */
function geo(a: Retangulo, corredor: boolean) {
  let x = r(a.x)
  let y = r(a.y)
  let w = r(a.w)
  let h = r(a.h)
  if (corredor) {
    if (a.w > a.h && h < CORREDOR_MIN) {
      y -= Math.round((CORREDOR_MIN - h) / 2)
      h = CORREDOR_MIN
    } else if (a.w <= a.h && w < CORREDOR_MIN) {
      x -= Math.round((CORREDOR_MIN - w) / 2)
      w = CORREDOR_MIN
    }
  }
  return { x, y, w, h }
}

function chao(ctx: Contexto, de = 0) {
  for (const [n, a] of AREAS_ANDAVEIS.slice(de).entries()) {
    const { x, y, w, h } = geo(a, de > 0 || n >= SALAS.length)
    ret(ctx, x, y, w, h, '#2e3450')
    for (let ix = 0; ix < w; ix += 12)
      for (let iy = 0; iy < h; iy += 12) {
        if (((ix + iy) / 12) % 2 === 0) ret(ctx, x + ix, y + iy, 12, 12, '#343b58')
        ret(ctx, x + ix, y + iy, 12, 1, '#252a44')
        ret(ctx, x + ix, y + iy, 1, 12, '#252a44')
      }
  }
}

function paredes(ctx: Contexto) {
  for (const s of SALAS) {
    const x = r(s.area.x)
    const y = r(s.area.y)
    const w = r(s.area.w)
    const h = r(s.area.h)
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

function infeccao(ctx: Contexto, t: number) {
  for (const s of SALAS) {
    const ox = r(s.area.x + 6 + ((s.id.length * 13) % 30))
    const oy = r(s.area.y + s.area.h - 12)
    halo(ctx, ox + 8, oy + 3, 22, '80,220,110', 3, 0.12)
    ret(ctx, ox, oy, 16, 5, '#2f9a4a')
    ret(ctx, ox + 3, oy - 3, 10, 3, '#2f9a4a')
    ret(ctx, ox + 6, oy + 5, 5, 5, '#2f9a4a')
    ret(ctx, ox + 2, oy, 6, 2, '#6fe08a')
    ret(ctx, ox + 5, oy - 3, 3, 1, '#a7f3d0')
    if (Math.floor(t * 2 + ox) % 3 === 0) ret(ctx, ox + 10, oy + 1, 2, 2, '#a7f3d0')
  }
}

function consoles(ctx: Contexto, e: Estado) {
  e.tarefas.forEach((tf, i) => {
    const p = (SALAS[i] as (typeof SALAS)[number]).tarefa
    const x = r(p.x)
    const y = r(p.y)
    const pisca = Math.floor(e.tempo * 3) % 2 === 0
    sombraDeContato(ctx, x, y + 9, 18)
    ret(ctx, x - 9, y - 8, 18, 16, TOKENS.contorno)
    ret(ctx, x - 8, y - 7, 16, 14, '#4a5278')
    ret(ctx, x - 8, y - 7, 16, 2, '#6c76a6')
    ret(ctx, x - 6, y - 5, 12, 8, '#0f1330')
    const tela = tf.feita ? '#46c46a' : pisca ? '#ffd25a' : '#d8a028'
    ret(ctx, x - 5, y - 4, 10, 6, tela)
    ret(ctx, x - 5, y - 4, 10, 1, tf.feita ? '#a7f3d0' : '#fff0a0')
    ret(ctx, x - 6, y + 4, 4, 2, '#22d3ee')
    if (!tf.feita) halo(ctx, x, y - 1, 18, '255,210,90', 3, 0.14)
  })
}

export function desenharCenaDoImpostor(ctx: Contexto, e: Estado, meus: CoresMini, colegas: CoresMini[]) {
  prepararPixelado(ctx)
  ret(ctx, 0, 0, 480, 270, '#04040e')
  const eu = e.jogadores[0]!
  const cx = Math.max(0, Math.min(MUNDO_L - 480, r(eu.x) - 240))
  const cy = Math.max(0, Math.min(MUNDO_A - 270, r(eu.y) - 135))
  ctx.save()
  ctx.translate(-cx, -cy)
  chao(ctx)
  paredes(ctx)
  // corredores por cima das paredes, para as portas ficarem abertas
  chao(ctx, SALAS.length)
  for (const a of AREAS_ANDAVEIS.slice(SALAS.length)) {
    const g = geo(a, true)
    if (a.w > a.h) {
      ret(ctx, g.x, g.y - 1, g.w, 1, TOKENS.contorno)
      ret(ctx, g.x, g.y + g.h, g.w, 1, TOKENS.contorno)
    } else {
      ret(ctx, g.x - 1, g.y, 1, g.h, TOKENS.contorno)
      ret(ctx, g.x + g.w, g.y, 1, g.h, TOKENS.contorno)
    }
  }
  infeccao(ctx, e.tempo)
  consoles(ctx, e)
  nomes(ctx)

  for (const corpo of e.corpos) {
    const cores = corpo.de === 0 ? meus : (colegas[corpo.de - 1] as CoresMini)
    const sprite = deitado(miniBonecoPixels(cores, 'baixo', 0))
    sombraDeContato(ctx, r(corpo.x), r(corpo.y) + 14, 30)
    desenharPixels(ctx, sprite, r(corpo.x) - sprite[0]!.length, r(corpo.y) - sprite.length, 2)
    ret(ctx, r(corpo.x) - 3, r(corpo.y) + 10, 6, 4, '#d23c3c')
    halo(ctx, r(corpo.x), r(corpo.y) + 10, 18, '210,60,60', 3, 0.14)
  }

  const ordem = e.jogadores.map((j, i) => ({ j, i })).filter(({ j }) => j.vivo).sort((a, b) => a.j.y - b.j.y)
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
  const g = ctx.createRadialGradient(r(eu.x) - cx, r(eu.y) - cy, 70, r(eu.x) - cx, r(eu.y) - cy, 170)
  g.addColorStop(0, 'rgba(4,4,14,0)')
  g.addColorStop(1, 'rgba(4,4,14,0.93)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 480, 270)

  // barra de tarefas chanfrada
  const feitas = e.tarefas.filter((t) => t.feita).length
  ret(ctx, 8, 6, 150, 20, 'rgba(10,8,30,0.92)')
  ret(ctx, 8, 6, 150, 1, '#8a90b8')
  ret(ctx, 8, 25, 150, 1, '#8a90b8')
  ret(ctx, 14, 12, 138, 8, '#1b1530')
  ret(ctx, 14, 12, Math.round((feitas / TOTAL_TAREFAS) * 138), 8, '#46c46a')
  ret(ctx, 14, 12, Math.round((feitas / TOTAL_TAREFAS) * 138), 2, '#a7f3d0')
}
