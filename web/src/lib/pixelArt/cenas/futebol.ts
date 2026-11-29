// Cena do Futebol espacial na arte Super 16-bit (480×270): arena orbital aberta, gramado em faixas,
// casco fino com propulsores, jogadores com sombra colada nos pés e placar chanfrado.
// O motor (lib/futebol.ts) continua dono da física: esta cena só desenha o estado.
import { miniBonecoPixels, type CoresMini } from '../../../arte/escola-boneco'
import { CAMPO, GOL, type Equipe, type Estado } from '../../futebol'
import { ALTURA, carregarSprite, desenharPixels, gerarEstrelas, LARGURA, pintarEstrelas, prepararPixelado, ret, type Contexto } from '../canvas'
import { moldura } from '../hudPixel'
import { halo, sombraDeContato } from '../iluminacao'
import { PoolDeParticulas } from '../particulas'
import { TOKENS } from '../paleta'
import { BANDEIRINHA, BOLA_GRADE, PALETAS, spriteDaGrade } from './spritesPixelwright'

export interface ArteDoFutebol {
  fundo: HTMLImageElement | null
}

const BASE = `${import.meta.env.BASE_URL}sprites/forca/`

/** Reaproveita a nebulosa da Forca como fundo (sem arte nova). */
export async function carregarArteDoFutebol(): Promise<ArteDoFutebol> {
  return { fundo: await carregarSprite(`${BASE}nebulosa.png`) }
}

// Campo na tela: margem para as traves e o casco.
const FX = 40
const FY = 60
const FW = 400
const FH = 150
const COR_EQUIPE: Record<Equipe, string> = { sol: '#fbbf24', gelo: '#22d3ee' }
const GRAMA = ['#2fb860', '#38c46a']
const LINHA = '#eafff0'
const ESTRELAS = gerarEstrelas(21, 70)

const px = (x: number) => Math.round(FX + (x / CAMPO.largura) * FW)
const py = (y: number) => Math.round(FY + (y / CAMPO.altura) * FH)

function casco(ctx: Contexto, t: number, p: PoolDeParticulas) {
  const y = FY + FH
  ret(ctx, FX - 14, y, FW + 28, 14, '#2a3160')
  ret(ctx, FX - 14, y, FW + 28, 3, '#4a5596')
  ret(ctx, FX - 10, y + 11, FW + 20, 3, TOKENS.contorno)
  ret(ctx, FX - 14, y + 5, FW + 28, 2, TOKENS.ciano)
  ret(ctx, FX - 14, y + 7, FW + 28, 1, '#0f6b80')
  // propulsores discretos
  for (const bx of [FX + 30, FX + 130, FX + FW - 160, FX + FW - 60]) {
    ret(ctx, bx, y + 14, 16, 5, '#3a4170')
    ret(ctx, bx + 2, y + 19, 12, 3, TOKENS.ciano)
    const f = Math.floor(t * 12 + bx) % 3
    ret(ctx, bx + 5, y + 22, 6, 5 + f, '#7de8f8')
    ret(ctx, bx + 7, y + 22, 2, 7 + f, '#ffffff')
    halo(ctx, bx + 8, y + 26, 18, '34,211,238', 3, 0.1)
    if (Math.floor(t * 10 + bx) % 5 === 0) p.emitir(bx + 8, y + 28, 1, ['#7de8f8', '#22d3ee'], { velocidade: 10, vida: 0.5, gravidade: 40 })
  }
}

function gramado(ctx: Contexto) {
  const faixas = 10
  for (let i = 0; i < faixas; i++) {
    const x = FX + Math.round((i * FW) / faixas)
    const w = Math.round(((i + 1) * FW) / faixas) - Math.round((i * FW) / faixas)
    ret(ctx, x, FY, w, FH, GRAMA[i % 2] as string)
  }
  // borda superior do gramado e tufos
  ret(ctx, FX, FY, FW, 2, '#1f8a49')
  for (let i = 0; i < 26; i++) {
    const x = FX + 12 + ((i * 53) % (FW - 24))
    const y = FY + 12 + ((i * 37) % (FH - 24))
    ret(ctx, x, y, 1, 2, '#2aa356')
    ret(ctx, x + 2, y + 1, 1, 2, '#2aa356')
  }
  const l = (x: number, y: number, w: number, h: number) => ret(ctx, x, y, w, h, LINHA)
  l(FX, FY, FW, 2)
  l(FX, FY + FH - 2, FW, 2)
  l(FX, FY, 2, FH)
  l(FX + FW - 2, FY, 2, FH)
  l(FX + FW / 2 - 1, FY, 2, FH)
  // círculo central em pixels
  for (let a = 0; a < Math.PI * 2; a += 0.04) ret(ctx, FX + FW / 2 + Math.cos(a) * 28, FY + FH / 2 + Math.sin(a) * 28, 2, 2, LINHA)
  ret(ctx, FX + FW / 2 - 2, FY + FH / 2 - 2, 4, 4, LINHA)
  // áreas
  const gy0 = py(GOL.de) - 14
  const gy1 = py(GOL.ate) + 14
  for (const lado of [0, 1]) {
    const x0 = lado ? FX + FW - 56 : FX
    l(x0, gy0, 56, 2)
    l(x0, gy1, 56, 2)
    l(lado ? x0 : x0 + 54, gy0, 2, gy1 - gy0 + 2)
    const ms = lado ? FX + FW - 40 : FX + 38
    ret(ctx, ms, FY + FH / 2 - 1, 3, 3, LINHA)
  }
  // escanteios
  for (const [cx, cy] of [[FX, FY], [FX + FW, FY], [FX, FY + FH], [FX + FW, FY + FH]] as const) {
    for (let a = 0; a < Math.PI / 2; a += 0.1) ret(ctx, cx + (cx === FX ? 1 : -1) * Math.cos(a) * 9, cy + (cy === FY ? 1 : -1) * Math.sin(a) * 9, 2, 2, LINHA)
  }
}

function gol(ctx: Contexto, lado: 0 | 1) {
  const y0 = py(GOL.de)
  const y1 = py(GOL.ate)
  const x = lado ? FX + FW : FX - 16
  ret(ctx, x, y0, 16, y1 - y0, '#d7dbea')
  for (let i = 0; i < 16; i += 3) ret(ctx, x + i, y0, 1, y1 - y0, '#8f96b4')
  for (let j = 0; j < y1 - y0; j += 3) ret(ctx, x, y0 + j, 16, 1, '#8f96b4')
  ret(ctx, x, y0 - 2, 16, 3, '#ffffff')
  ret(ctx, x, y1 - 1, 16, 3, '#ffffff')
  ret(ctx, lado ? x + 14 : x, y0 - 2, 2, y1 - y0 + 5, '#ffffff')
}

const OUTROS: CoresMini[] = [
  { pele: '#d99a6c', cabelo: '#2a1a12', camisa: '#fff', calca: '#2a3160', calcado: '#2a2230', longo: false, careca: false, detalhe: null },
  { pele: '#e8b48a', cabelo: '#b5481c', camisa: '#fff', calca: '#2a3160', calcado: '#2a2230', longo: true, careca: false, detalhe: null },
  { pele: '#a8714a', cabelo: '#111111', camisa: '#fff', calca: '#2a3160', calcado: '#2a2230', longo: false, careca: true, detalhe: null },
]

function mm(restante: number) {
  const s = Math.ceil(restante)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export interface OpcoesDoFutebol {
  meus: CoresMini
  /** Boneco de quem comanda o Gelo (partida ao vivo). */
  doGelo?: CoresMini
  /** Equipe de quem olha, para marcar o jogador comandado. */
  minhaEquipe?: Equipe
  /** Campo visto ao contrário (quem joga de Gelo ataca para a direita da tela). */
  espelhar?: boolean
}

export function desenharCenaDoFutebol(ctx: Contexto, e: Estado, particulas: PoolDeParticulas, arte: ArteDoFutebol, o: OpcoesDoFutebol) {
  const { meus, doGelo, minhaEquipe = 'sol', espelhar = false } = o
  prepararPixelado(ctx)
  const t = e.tempo
  ctx.save()
  if (espelhar) {
    ctx.translate(LARGURA, 0)
    ctx.scale(-1, 1)
  }
  ret(ctx, 0, 0, LARGURA, ALTURA, TOKENS.espaco)
  if (arte.fundo) {
    ctx.drawImage(arte.fundo, 0, 0, LARGURA, ALTURA)
    ret(ctx, 0, 0, LARGURA, ALTURA, 'rgba(8,6,28,0.45)')
  }
  pintarEstrelas(ctx, ESTRELAS, t)
  // planetinha no canto
  halo(ctx, 452, 246, 22, '34,211,238', 3, 0.1)
  ctx.fillStyle = '#22d3ee'
  ctx.beginPath()
  ctx.arc(452, 246, 10, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#7de8f8'
  ctx.beginPath()
  ctx.arc(449, 243, 5, 0, Math.PI * 2)
  ctx.fill()

  casco(ctx, t, particulas)
  gramado(ctx)
  gol(ctx, 0)
  gol(ctx, 1)
  // bandeirinhas de escanteio (Pixelwright), ondulando devagar
  const bandeira = spriteDaGrade(BANDEIRINHA[Math.floor(t * 3) % 2] as readonly string[], PALETAS.bandeira)
  for (const [cx, cy] of [[FX, FY], [FX + FW, FY], [FX, FY + FH], [FX + FW, FY + FH]] as const) {
    ctx.drawImage(bandeira, cx - 4, cy - 28, bandeira.width * 2, bandeira.height * 2)
  }

  // jogadores de trás para a frente
  const ordem = e.jogadores.map((j, i) => ({ j, i })).sort((a, b) => a.j.y - b.j.y)
  let outro = 0
  for (const { j, i } of ordem) {
    const x = px(j.x)
    const y = py(j.y)
    const meuAlvo = j.equipe === 'sol' ? i === e.controlado : !!doGelo && i === e.controladoGelo
    const controlado = j.equipe === minhaEquipe && meuAlvo
    const base = j.equipe === 'sol' && meuAlvo ? meus : j.equipe === 'gelo' && meuAlvo && doGelo ? doGelo : null
    const cores: CoresMini = base ? { ...base, camisa: COR_EQUIPE[j.equipe], detalhe: COR_EQUIPE[j.equipe] } : { ...(OUTROS[outro++ % OUTROS.length] as CoresMini), camisa: COR_EQUIPE[j.equipe], detalhe: COR_EQUIPE[j.equipe] }
    const mexendo = Math.abs(j.vx) + Math.abs(j.vy) > 1
    const quadro = mexendo ? ((Math.floor(t * 8) % 2) + 1 as 1 | 2) : 0
    const dir = Math.abs(j.vx) > Math.abs(j.vy) ? (j.vx > 0 ? 'direita' : 'esquerda') : j.fy < 0 && j.vy < 0 ? 'cima' : j.fy > 0 || j.vy > 0 ? 'baixo' : j.fx >= 0 ? 'direita' : 'esquerda'
    // anel do jogador comandado, no chão
    if (controlado) for (let a = 0; a < Math.PI * 2; a += 0.12) ret(ctx, x + Math.cos(a) * 15, y + 1 + Math.sin(a) * 6, 2, 1, TOKENS.cianoClaro)
    sombraDeContato(ctx, x, y, 22, 'rgba(10,50,25,0.6)')
    const sprite = miniBonecoPixels(cores, dir, quadro)
    desenharPixels(ctx, sprite, x - sprite[0]!.length, y - sprite.length * 2 + 3, 2)
  }

  // bola com sombra e rastro
  const bx = px(e.bola.x)
  const by = py(e.bola.y)
  const v = Math.hypot(e.bola.vx, e.bola.vy)
  if (v > 40) for (let k = 1; k <= 4; k++) ret(ctx, bx - (e.bola.vx / v) * k * 5, by - 4 - (e.bola.vy / v) * k * 5, 4 - k > 1 ? 3 : 2, 3 - (k > 2 ? 1 : 0), `rgba(165,243,252,${0.55 - k * 0.11})`)
  sombraDeContato(ctx, bx, by + 2, 10, 'rgba(10,50,25,0.6)')
  const bola = spriteDaGrade(BOLA_GRADE, PALETAS.bola)
  ctx.drawImage(bola, bx - 5, by - 9)
  particulas.desenhar(ctx)
  ctx.restore()

  // placar chanfrado
  const w = 190
  const x0 = (LARGURA - w) / 2
  moldura(ctx, x0, 6, w, 38)
  ctx.textBaseline = 'top'
  ctx.font = '10px "Press Start 2P", monospace'
  ctx.fillStyle = COR_EQUIPE.sol
  ctx.textAlign = 'left'
  ctx.fillText('SOL', x0 + 14, 14)
  ctx.fillStyle = COR_EQUIPE.gelo
  ctx.textAlign = 'right'
  ctx.fillText('GELO', x0 + w - 14, 14)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.fillText(`${e.sol}  ${e.gelo}`, x0 + w / 2, 14)
  ctx.fillStyle = TOKENS.estrela
  ctx.fillText(mm(e.restante), x0 + w / 2, 29)
  ctx.textAlign = 'left'
  if (e.aviso) {
    ctx.font = '8px "Press Start 2P", monospace'
    ctx.fillStyle = '#ffffff'
    ctx.fillText(e.aviso, 10, 254)
  }
}
