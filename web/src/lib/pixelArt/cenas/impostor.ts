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

export type Tema = 'nave' | 'escola'
let tema: Tema = 'nave'
/** Troca o cenário (nave ou escola do IF). O cenário pré-desenhado é refeito na próxima chamada. */
export function usarTema(novo: Tema) {
  if (novo !== tema) {
    tema = novo
    cenario = null
  }
}

// Nomes das 11 salas do mapa quando o cenário é a escola (mesma geometria e mesmas rotas da nave).
const NOMES_DA_ESCOLA: Record<string, string> = {
  lab: 'Laboratório 1',
  ponte: 'Biblioteca',
  comunicacao: 'COPED',
  eletrica: 'Lab. CAD',
  armazem: 'Sala 7',
  refeitorio: 'Pátio',
  escudos: 'Sala 8',
  motor: 'Cozinha',
  reator: 'Lavanderia',
  oxigenio: 'Leitura',
  enfermaria: 'WC',
}
const nomeDaSala = (s: { id: string; nome: string }) => (tema === 'escola' ? (NOMES_DA_ESCOLA[s.id] ?? s.nome) : s.nome)

const PISO = {
  nave: { a: '#2e3450', b: '#343b58', linha: '#252a44', topo: '#4a5278', luz: '#6c76a6', lado: '#3a4166' },
  escola: { a: '#c9c2a8', b: '#d6d0b8', linha: '#a9a28a', topo: '#e8e2cc', luz: '#7fb069', lado: '#b9b298' },
}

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
  const c = PISO[tema]
  ret(ctx, x, y, w, h, c.a)
  for (let ix = 0; ix < w; ix += 12)
    for (let iy = 0; iy < h; iy += 12) {
      if (((ix + iy) / 12) % 2 === 0) ret(ctx, x + ix, y + iy, Math.min(12, w - ix), Math.min(12, h - iy), c.b)
      ret(ctx, x + ix, y + iy, Math.min(12, w - ix), 1, c.linha)
      ret(ctx, x + ix, y + iy, 1, Math.min(12, h - iy), c.linha)
    }
}

function paredes(ctx: Contexto) {
  for (const s of SALAS) {
    const { x, y, w, h } = geo(s.area)
    // parede de cima (face mais alta), com contorno
    const c = PISO[tema]
    ret(ctx, x - 3, y - 8, w + 6, 8, c.topo)
    ret(ctx, x - 3, y - 8, w + 6, 2, c.luz)
    ret(ctx, x - 3, y - 1, w + 6, 1, TOKENS.contorno)
    ret(ctx, x - 3, y - 9, w + 6, 1, TOKENS.contorno)
    ret(ctx, x - 3, y - 8, 3, h + 9, c.lado)
    ret(ctx, x + w, y - 8, 3, h + 9, c.lado)
    ret(ctx, x - 4, y - 9, 1, h + 10, TOKENS.contorno)
    ret(ctx, x + w + 3, y - 9, 1, h + 10, TOKENS.contorno)
    ret(ctx, x - 3, y + h, w + 6, 3, c.lado)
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
    ctx.fillStyle = tema === 'escola' ? '#e8e2cc' : '#0f1330'
    ctx.fillText(SEM_ACENTO(nomeDaSala(s)), x + 6, y - 6)
    ctx.fillStyle = tema === 'escola' ? '#1f4d2b' : '#c3c9ee'
    ctx.fillText(SEM_ACENTO(nomeDaSala(s)), x + 5, y - 7)
  }
}


// ---- móveis da escola (só no tema "escola"; tudo desenhado por código, sem imagens de terceiros) ----
function mesa(ctx: Contexto, x: number, y: number, w = 22, h = 12) {
  ret(ctx, x, y + h, w, 2, 'rgba(40,30,20,0.35)')
  ret(ctx, x, y, w, h, '#a8743c')
  ret(ctx, x, y, w, 2, '#d19a58')
  ret(ctx, x, y + h - 1, w, 1, '#6b4620')
}
function cadeira(ctx: Contexto, x: number, y: number) {
  ret(ctx, x, y, 8, 8, '#2f6f8f')
  ret(ctx, x, y, 8, 2, '#4f95b8')
}
function carteira(ctx: Contexto, x: number, y: number) {
  mesa(ctx, x, y, 20, 10)
  cadeira(ctx, x + 6, y + 14)
}
function quadroVerde(ctx: Contexto, x: number, y: number, w: number) {
  ret(ctx, x - 1, y - 1, w + 2, 12, '#e8e2cc')
  ret(ctx, x, y, w, 10, '#2f5d3a')
  ret(ctx, x + 3, y + 3, Math.round(w / 3), 1, '#d9e8d2')
}
function estante(ctx: Contexto, x: number, y: number, w: number) {
  ret(ctx, x, y, w, 14, '#6b4620')
  const livros = ['#c0453a', '#3a6fc0', '#e0b43a', '#4fa070', '#8a4fb0']
  for (let i = 0; i < w - 3; i += 4) ret(ctx, x + 2 + i, y + 2, 3, 10, livros[(i / 4) % livros.length] as string)
  ret(ctx, x, y + 13, w, 1, '#3d2610')
}
function sofa(ctx: Contexto, x: number, y: number, w: number) {
  ret(ctx, x, y, w, 14, '#8a3a4a')
  ret(ctx, x, y, w, 4, '#a85264')
  ret(ctx, x + 2, y + 6, w - 4, 6, '#9c4658')
}
function bancada(ctx: Contexto, x: number, y: number, w: number) {
  ret(ctx, x, y, w, 12, '#b9bfc9')
  ret(ctx, x, y, w, 3, '#e6eaf0')
  ret(ctx, x, y + 11, w, 1, '#7d8594')
}
function maquina(ctx: Contexto, x: number, y: number) {
  ret(ctx, x, y, 22, 24, '#dfe4ec')
  ret(ctx, x, y, 22, 3, '#f4f6fa')
  ret(ctx, x + 5, y + 8, 12, 12, '#7d8594')
  ret(ctx, x + 7, y + 10, 8, 8, '#4f6a8a')
}
function arvore(ctx: Contexto, x: number, y: number) {
  ret(ctx, x + 6, y + 18, 6, 10, '#6b4620')
  ret(ctx, x, y + 4, 18, 16, '#2f7a3a')
  ret(ctx, x + 3, y, 12, 8, '#3f9a4a')
  ret(ctx, x + 4, y + 6, 4, 3, '#6fc078')
}
function box(ctx: Contexto, x: number, y: number) {
  ret(ctx, x, y, 16, 22, '#cfd6df')
  ret(ctx, x, y, 16, 2, '#f4f6fa')
  ret(ctx, x + 5, y + 8, 6, 8, '#f4f6fa')
  ret(ctx, x + 5, y + 8, 6, 2, '#aeb6c2')
}

function moveisDaEscola(ctx: Contexto) {
  const p = (id: string) => {
    const a = salaPorId(id).area
    return { x: r(a.x), y: r(a.y), w: r(a.w), h: r(a.h) }
  }
  for (const id of ['armazem', 'escudos', 'lab', 'eletrica']) {
    const a = p(id)
    quadroVerde(ctx, a.x + Math.round(a.w / 2) - 30, a.y + 5, 60)
    const colunas = id === 'lab' || id === 'eletrica' ? 3 : 4
    for (let c = 0; c < colunas; c++) for (let l = 0; l < 2; l++) carteira(ctx, a.x + 14 + c * Math.round((a.w - 28) / colunas), a.y + 44 + l * 34)
  }
  { // biblioteca
    const a = p('ponte')
    for (let i = 0; i < 4; i++) estante(ctx, a.x + 8 + i * 42, a.y + 6, 36)
    mesa(ctx, a.x + 30, a.y + 62, 48, 14)
    mesa(ctx, a.x + 100, a.y + 62, 48, 14)
    cadeira(ctx, a.x + 50, a.y + 80)
  }
  { // COPED
    const a = p('comunicacao')
    sofa(ctx, a.x + 10, a.y + 10, 56)
    mesa(ctx, a.x + 90, a.y + 14, 56, 14)
    cadeira(ctx, a.x + 110, a.y + 34)
    mesa(ctx, a.x + 24, a.y + 62, 34, 12)
  }
  { // pátio: grama, árvores, mesas e bancos
    const a = p('refeitorio')
    ret(ctx, a.x, a.y, a.w, a.h, '#3f8a46')
    for (let ix = 0; ix < a.w; ix += 14) for (let iy = 0; iy < a.h; iy += 14) if (((ix + iy) / 14) % 2 === 0) ret(ctx, a.x + ix, a.y + iy, 14, 14, '#4a9a52')
    arvore(ctx, a.x + 24, a.y + 18)
    arvore(ctx, a.x + a.w - 44, a.y + 18)
    mesa(ctx, a.x + 150, a.y + 96, 46, 14)
    mesa(ctx, a.x + 250, a.y + 96, 46, 14)
    arvore(ctx, a.x + a.w - 44, a.y + a.h - 44)
  }
  { // cozinha
    const a = p('motor')
    bancada(ctx, a.x + 8, a.y + 10, 80)
    ret(ctx, a.x + 96, a.y + 8, 24, 16, '#3a3f4a')
    ret(ctx, a.x + 100, a.y + 11, 6, 6, '#e0603a')
    ret(ctx, a.x + 110, a.y + 11, 6, 6, '#e0b43a')
    mesa(ctx, a.x + 40, a.y + 62, 70, 14)
  }
  { // lavanderia
    const a = p('reator')
    for (let i = 0; i < 4; i++) maquina(ctx, a.x + 10 + i * 34, a.y + 12)
    bancada(ctx, a.x + 20, a.y + 70, 90)
  }
  { // espaço de leitura
    const a = p('oxigenio')
    estante(ctx, a.x + 8, a.y + 6, 60)
    estante(ctx, a.x + 100, a.y + 6, 60)
    sofa(ctx, a.x + 14, a.y + 66, 40)
    sofa(ctx, a.x + 110, a.y + 66, 40)
  }
  { // banheiros
    const a = p('enfermaria')
    for (let i = 0; i < 4; i++) box(ctx, a.x + 12 + i * 30, a.y + 10)
    bancada(ctx, a.x + 20, a.y + 74, 120)
  }
}

let cenario: HTMLCanvasElement | null = null
let fonteProntaNoCenario = false

/** Chão, paredes e nomes do mapa inteiro, desenhados uma vez só (refeitos quando a fonte pixel chega). */
export function camadaDoCenario(): HTMLCanvasElement {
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
  if (tema === 'escola') moveisDaEscola(ctx)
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
    if (tema === 'escola') {
      // computador da escola: monitor, base e teclado; a tela acende enquanto a tarefa não foi feita
      sombraDeContato(ctx, x, y + 14, 36)
      ret(ctx, x - 13, y - 12, 26, 18, '#2a2f3a')
      ret(ctx, x - 11, y - 10, 22, 14, tf.feita ? '#2f5d3a' : pisca ? '#7fd0ff' : '#4f95b8')
      if (!tf.feita) ret(ctx, x - 8, y - 6, 10, 2, '#d9f1ff')
      ret(ctx, x - 3, y + 6, 6, 4, '#2a2f3a')
      ret(ctx, x - 12, y + 10, 24, 5, '#cfd6df')
      if (!tf.feita) halo(ctx, x, y - 4, 26, '120,210,255', 3, 0.14)
      continue
    }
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
