// Cena do Caça-bugs na arte Super 16-bit (480×270): masmorra espacial com pedra, musgo,
// tochas, núcleos verdes pulsantes, herói com as cores do Hangar, bugs e o chefão olho roxo.
// Por enquanto é só uma prévia: o jogo no ar ainda usa a arte antiga.
import { avatarPadrao } from '../../avatar'
import { coresDoMini, miniBonecoPixels, type CoresMini } from '../../../arte/escola-boneco'
import { figuraPixels } from '../../../arte/jogos'
import { ALTURA, carregarSprite, desenharPixels, LARGURA, prepararPixelado, ret, type Contexto } from '../canvas'
import { coracao, moldura } from '../hudPixel'
import { halo, sombraDeContato, vinheta } from '../iluminacao'
import { PoolDeParticulas } from '../particulas'
import { TOKENS } from '../paleta'

export interface ArteDoCacaBugs {
  chefe: HTMLImageElement | null
  borda: HTMLImageElement | null
}

const BASE = `${import.meta.env.BASE_URL}sprites/cacabugs/`

export async function carregarArteDoCacaBugs(): Promise<ArteDoCacaBugs> {
  const [chefe, borda] = await Promise.all([carregarSprite(`${BASE}chefe.png`), carregarSprite(`${BASE}borda.png`)])
  return { chefe, borda }
}

export interface EstadoDaCenaDoCacaBugs {
  vidas: number
  pontos: number
  bugs: number
  totalDeBugs: number
  /** 0 a 1. */
  vidaDoChefe: number
  tempo: number
}

const PEDRA = { fundo: '#10142e', junta: '#0c0f26', luz: '#1f2652', coluna: '#232b5e', colunaLuz: '#32407f' }

function paredeDeTijolos(ctx: Contexto) {
  ret(ctx, 0, 0, LARGURA, ALTURA, PEDRA.fundo)
  for (let y = 0; y < ALTURA; y += 12) {
    const desloc = (y / 12) % 2 ? 10 : 0
    ret(ctx, 0, y + 11, LARGURA, 1, PEDRA.junta)
    for (let x = -desloc; x < LARGURA; x += 20) {
      ret(ctx, x + 19, y, 1, 12, PEDRA.junta)
      ret(ctx, x + 1, y + 1, 17, 1, PEDRA.luz)
    }
  }
}

function paredeLateral(ctx: Contexto, x: number, t: number) {
  const w = 30
  ret(ctx, x, 0, w, ALTURA, '#a84f33')
  for (let y = 0; y < ALTURA; y += 14) {
    const desloc = (y / 14) % 2 ? 8 : 0
    ret(ctx, x, y + 13, w, 1, '#6e3322')
    for (let bx = -desloc; bx < w; bx += 16) {
      ret(ctx, x + Math.max(0, bx + 15), y, 1, 14, '#6e3322')
      ret(ctx, x + Math.max(0, bx), y, 15, 2, '#c8694a')
    }
  }
  ret(ctx, x + (x === 0 ? w - 4 : 0), 0, 4, ALTURA, '#7a3a26')
  for (let y = 40; y < ALTURA; y += 70) ret(ctx, x + 6 + (y % 5), y, 12, 3, '#3f9a5a')
  void t
}

function coluna(ctx: Contexto, x: number) {
  ret(ctx, x, 0, 26, ALTURA, PEDRA.coluna)
  ret(ctx, x, 0, 3, ALTURA, PEDRA.colunaLuz)
  ret(ctx, x + 23, 0, 3, ALTURA, '#171c42')
  for (let y = 18; y < ALTURA; y += 40) {
    ret(ctx, x - 3, y, 32, 5, PEDRA.colunaLuz)
    ret(ctx, x - 3, y + 5, 32, 2, '#171c42')
  }
}

function nucleo(ctx: Contexto, x: number, y: number, t: number, fase: number) {
  const pulso = 0.5 + 0.5 * Math.sin(t * 2.4 + fase)
  halo(ctx, x, y, 30 + pulso * 6, '52,211,153', 4, 0.14 + pulso * 0.05)
  ctx.strokeStyle = '#1b6b55'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(x, y, 18 + pulso * 2, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#0f4a3a'
  ctx.beginPath()
  ctx.arc(x, y, 15, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#34d399'
  ctx.beginPath()
  ctx.arc(x, y, 12, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = pulso > 0.6 ? '#a7f3d0' : '#6ee7b7'
  ctx.beginPath()
  ctx.arc(x - 2, y - 2, 7, 0, Math.PI * 2)
  ctx.fill()
  ret(ctx, x - 6, y - 6, 3, 3, '#ecfdf5')
}

function tocha(ctx: Contexto, x: number, y: number, t: number, p: PoolDeParticulas) {
  halo(ctx, x + 3, y - 6, 34, '255,178,60', 5, 0.17)
  ret(ctx, x + 1, y, 5, 26, '#6b3b1e')
  ret(ctx, x + 1, y, 2, 26, '#9a5a2c')
  ret(ctx, x - 1, y - 2, 9, 4, '#3a2a4a')
  const f = Math.floor(t * 9 + x) % 3
  ret(ctx, x, y - 12 - f, 7, 10 + f, '#ff8a1f')
  ret(ctx, x + 1, y - 15 - f, 5, 12 + f, '#ffb23c')
  ret(ctx, x + 2, y - 10, 3, 8, '#fff0a0')
  if (Math.floor(t * 8 + x) % 4 === 0) p.emitir(x + 3, y - 18, 1, ['#ffb23c', '#ff8a1f', '#fff0a0'], { velocidade: 14, vida: 0.7, gravidade: -22 })
}

const LADO = 136

function plataforma(ctx: Contexto, arte: ArteDoCacaBugs, x: number, y: number, largura: number) {
  if (!arte.borda) {
    ret(ctx, x, y, largura, 14, '#b5603c')
    return
  }
  // sombra sob a plataforma
  ret(ctx, x + 2, y + 32, largura - 4, 6, 'rgba(12,15,38,0.5)')
  for (let ix = 0; ix < largura; ix += LADO) {
    const w = Math.min(LADO, largura - ix)
    ctx.drawImage(arte.borda, 0, 0, Math.min(128, w), 32, x + ix, y, Math.min(128, w), 32)
  }
}

function escada(ctx: Contexto, x: number, y: number, altura: number) {
  ret(ctx, x, y, 3, altura, '#7a4a24')
  ret(ctx, x + 14, y, 3, altura, '#7a4a24')
  ret(ctx, x, y, 1, altura, '#a8703a')
  for (let k = 4; k < altura; k += 10) {
    ret(ctx, x + 3, y + k, 11, 3, '#9a5a2c')
    ret(ctx, x + 3, y + k, 11, 1, '#c98650')
  }
}

function monstro(ctx: Contexto, id: number, x: number, y: number, t: number, rotulo: string) {
  const bob = Math.round(Math.sin(t * 3 + id) * 1)
  sombraDeContato(ctx, x + 16, y + 33, 22)
  desenharPixels(ctx, figuraPixels(id), x, y + bob, 2)
  // etiqueta com a linha de código que ele carrega
  ctx.font = '6px "Press Start 2P", monospace'
  const w = Math.ceil(ctx.measureText(rotulo).width) + 8
  ret(ctx, x + 16 - w / 2, y - 12, w, 10, '#0f1330')
  ret(ctx, x + 16 - w / 2, y - 12, w, 1, TOKENS.borda)
  ret(ctx, x + 16 - w / 2, y - 3, w, 1, TOKENS.borda)
  ctx.fillStyle = '#e5e7f5'
  ctx.textBaseline = 'top'
  ctx.fillText(rotulo, x + 16 - w / 2 + 4, y - 10)
}

export function desenharCenaDoCacaBugs(ctx: Contexto, e: EstadoDaCenaDoCacaBugs, particulas: PoolDeParticulas, arte: ArteDoCacaBugs, cores?: CoresMini) {
  prepararPixelado(ctx)
  const t = e.tempo
  paredeDeTijolos(ctx)
  coluna(ctx, 118)
  coluna(ctx, 270)
  coluna(ctx, 420)
  // faixa de núcleos verdes ao fundo (desenhada depois das paredes laterais)
  ret(ctx, 0, 48, LARGURA, 54, '#0c1030')
  for (let i = 0; i < 6; i++) nucleo(ctx, 62 + i * 70, 75, t, i)

  // plataformas ao fundo e escadas
  plataforma(ctx, arte, 60, 112, 150)
  plataforma(ctx, arte, 250, 150, 140)
  plataforma(ctx, arte, 330, 76, 140)
  escada(ctx, 70, 144, 84)
  escada(ctx, 410, 108, 100)
  if (Math.floor(t * 12) % 3 === 0) particulas.emitir(62 + (Math.floor(t * 12) % 6) * 70, 80, 1, ['#34d399', '#a7f3d0'], { velocidade: 8, vida: 1.2, gravidade: 14 })
  tocha(ctx, 150, 160, t, particulas)
  tocha(ctx, 330, 120, t, particulas)
  tocha(ctx, 440, 80, t, particulas)

  // chão
  plataforma(ctx, arte, 0, 232, LARGURA)
  ret(ctx, 0, 250, LARGURA, 20, '#3a2418')
  for (let x = 0; x < LARGURA; x += 24) ret(ctx, x, 252, 22, 8, '#4a2e1e')

  // chefão sobre a plataforma de cima
  if (arte.chefe) {
    const by = 56 + Math.round(Math.sin(t * 1.6) * 3)
    sombraDeContato(ctx, 395, 110, 44)
    halo(ctx, 396, by + 40, 54, '167,139,250', 4, 0.1)
    ctx.drawImage(arte.chefe, 356, by)
  }

  // monstros com código errado
  monstro(ctx, 24, 112, 79, t, 'x = = 5')
  monstro(ctx, 20, 262, 113, t, 'prit("oi")')
  monstro(ctx, 28, 372, 198, t, 'else:')

  // herói com as cores do Hangar (escala 2) e tiro
  const heroi = miniBonecoPixels(cores ?? coresDoMini(avatarPadrao('aluno')), 'direita', Math.floor(t * 6) % 2 === 0 ? 1 : 2)
  sombraDeContato(ctx, 78, 233, 22)
  desenharPixels(ctx, heroi, 66, 233 - heroi.length * 2, 2)
  const hx = 94
  const hy = 214
  ret(ctx, hx, hy - 1, 280, 4, '#22d3ee')
  ret(ctx, hx, hy, 280, 2, '#d8faff')
  ret(ctx, hx - 2, hy - 2, 6, 6, '#a5f3fc')
  halo(ctx, hx + 280, hy + 1, 18, '165,243,252', 3, 0.28)
  particulas.emitir(hx + 280, hy + 1, 6, ['#22d3ee', '#fff0a0', '#ffffff'], { velocidade: 70, vida: 0.4, gravidade: 90 })
  particulas.desenhar(ctx)

  paredeLateral(ctx, 0, t)
  paredeLateral(ctx, LARGURA - 30, t)
  vinheta(ctx, LARGURA, ALTURA, '8,6,22', 4, 0.5)

  // HUD
  moldura(ctx, 8, 8, 176, 44)
  ctx.save()
  ctx.scale(2, 2)
  for (let i = 0; i < 3; i++) coracao(ctx, 9 + i * 9, 9, i < e.vidas)
  ctx.restore()
  ctx.textBaseline = 'top'
  ctx.font = '8px "Press Start 2P", monospace'
  ctx.fillStyle = TOKENS.estrela
  ctx.fillText(`PONTOS ${e.pontos}`, 90, 15)
  ctx.fillStyle = TOKENS.cianoClaro
  ctx.fillText(`BUGS ${e.bugs}/${e.totalDeBugs}`, 90, 29)
  // barra do chefão
  moldura(ctx, 196, 8, 270, 22, { borda: '#5b3aa8', rebite: '#f472b6' })
  for (const dx of [188, 462]) {
    ret(ctx, dx + 4, 14, 2, 10, '#a78bfa')
    ret(ctx, dx + 2, 16, 2, 6, '#7c5ce0')
    ret(ctx, dx, 17, 2, 4, '#5b3aa8')
  }
  ret(ctx, 204, 15, 254, 8, '#1a0f2e')
  ret(ctx, 204, 15, Math.round(254 * e.vidaDoChefe), 8, '#e0334f')
  ret(ctx, 204, 15, Math.round(254 * e.vidaDoChefe), 2, '#ff8aa4')
  ctx.font = '6px "Orbita Pixel Acentos", "Press Start 2P", monospace'
  ctx.fillStyle = '#ff8aa4'
  ctx.fillText('CHEFÃO', 200, 33)
}
