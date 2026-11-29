// Cena do Futebol espacial: o campo vem de uma imagem pronta (fundo com nebulosa, planeta,
// moldura e gols) e tudo o que se mexe é desenhado por cima, em pixels grandes e inteiros:
// jogadores, bola, nomes, setinha, anéis, estrelas passando e placar.
// O motor (lib/futebol.ts) continua dono da física: esta cena só desenha o estado.
import { miniBonecoPixels, type CoresMini } from '../../../arte/escola-boneco'
import { CAMPO, type Equipe, type Estado } from '../../futebol'
import { carregarSprite, desenharPixels, ret, sorteioFixo, type Contexto } from '../canvas'
import { moldura } from '../hudPixel'
import { BOLA_GRADE, PALETAS, spriteDaGrade } from './spritesPixelwright'

/** Tela interna do futebol: 1920×1080 (16:9), 4× a grade de 480×270 usada pelo resto da arte. */
export const LARGURA_FUTEBOL = 1920
export const ALTURA_FUTEBOL = 1080
const Z = 4

export interface ArteDoFutebol {
  fundo: HTMLImageElement | null
}

const BASE = `${import.meta.env.BASE_URL}sprites/futebol/`

export async function carregarArteDoFutebol(): Promise<ArteDoFutebol> {
  return { fundo: await carregarSprite(`${BASE}campo.webp`) }
}

// Cantos do gramado na imagem (fração da largura e da altura): o campo é um trapézio.
const TE = [0.159, 0.2295] as const
const TD = [0.845, 0.2295] as const
const BE = [0.1075, 0.8185] as const
const BD = [0.8925, 0.8185] as const
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Leva um ponto do campo do jogo (280×120) para a tela. `espelhar` troca esquerda e direita. */
export function noCampo(x: number, y: number, espelhar = false): [number, number] {
  const u0 = x / CAMPO.largura
  const u = espelhar ? 1 - u0 : u0
  const v = y / CAMPO.altura
  const esq = lerp(TE[0], BE[0], v)
  const dir = lerp(TD[0], BD[0], v)
  return [Math.round(lerp(esq, dir, u) * LARGURA_FUTEBOL), Math.round(lerp(TE[1], BE[1], v) * ALTURA_FUTEBOL)]
}

const COR_EQUIPE: Record<Equipe, string> = { sol: '#fbbf24', gelo: '#22d3ee' }
const ALCANCE_DA_BOLA = 11

/** Nomes espaciais de jogadores, na ordem da formação de cada equipe. */
export const NOMES_PADRAO: Record<Equipe, readonly string[]> = {
  sol: ['Nova', 'Órion', 'Lyra'],
  gelo: ['Vega', 'Cometa', 'Atlas'],
}

const OUTROS: CoresMini[] = [
  { pele: '#d99a6c', cabelo: '#2a1a12', camisa: '#fff', calca: '#2a3160', calcado: '#2a2230', longo: false, careca: false, detalhe: null },
  { pele: '#e8b48a', cabelo: '#b5481c', camisa: '#fff', calca: '#2a3160', calcado: '#2a2230', longo: true, careca: false, detalhe: null },
  { pele: '#a8714a', cabelo: '#111111', camisa: '#fff', calca: '#2a3160', calcado: '#2a2230', longo: false, careca: true, detalhe: null },
]

// Estrelas que passam devagar, em três velocidades, só fora da moldura do campo.
const SORTEIO = sorteioFixo(33)
const ESTRELAS = Array.from({ length: 70 }, () => ({
  x: SORTEIO() * LARGURA_FUTEBOL,
  y: SORTEIO() * ALTURA_FUTEBOL,
  v: 6 + Math.floor(SORTEIO() * 3) * 9,
  t: SORTEIO() < 0.2 ? 12 : 8,
  fase: SORTEIO() * 6,
}))

function estrelasPassando(ctx: Contexto, t: number) {
  ctx.save()
  // região fora do campo e da moldura (buraco em "evenodd")
  ctx.beginPath()
  ctx.rect(0, 0, LARGURA_FUTEBOL, ALTURA_FUTEBOL)
  const p = [
    [0.1, 0.205],
    [0.89, 0.205],
    [0.94, 0.96],
    [0.06, 0.96],
  ] as const
  p.forEach(([fx, fy], i) => (i === 0 ? ctx.moveTo(fx * LARGURA_FUTEBOL, fy * ALTURA_FUTEBOL) : ctx.lineTo(fx * LARGURA_FUTEBOL, fy * ALTURA_FUTEBOL)))
  ctx.closePath()
  ctx.clip('evenodd')
  for (const s of ESTRELAS) {
    const x = (((s.x - t * s.v) % LARGURA_FUTEBOL) + LARGURA_FUTEBOL) % LARGURA_FUTEBOL
    const brilho = 0.55 + 0.45 * Math.sin(t * 2 + s.fase)
    ctx.fillStyle = s.v > 20 ? `rgba(255,255,255,${brilho})` : `rgba(156,163,199,${brilho})`
    ctx.fillRect(Math.round(x / 4) * 4, Math.round(s.y / 4) * 4, s.t, s.t)
    if (s.t === 12) {
      ctx.fillStyle = `rgba(229,231,245,${brilho * 0.6})`
      ctx.fillRect(Math.round(x / 4) * 4 - 8, Math.round(s.y / 4) * 4 + 4, 28, 4)
    }
  }
  ctx.restore()
}

function anel(ctx: Contexto, x: number, y: number, rx: number, ry: number, cor: string, espessura: number) {
  ctx.strokeStyle = cor
  ctx.lineWidth = espessura
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.stroke()
}

function etiqueta(ctx: Contexto, texto: string, x: number, y: number, cor: string) {
  ctx.font = '28px "Press Start 2P", monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 8
  ctx.strokeStyle = 'rgba(8,10,28,0.92)'
  ctx.strokeText(texto, x, y)
  ctx.fillStyle = cor
  ctx.fillText(texto, x, y)
}

function seta(ctx: Contexto, x: number, y: number, cor: string) {
  // triângulo para baixo, feito de degraus de pixel (4 px) com contorno escuro
  for (let i = 0; i < 5; i++) {
    const w = (5 - i) * 8
    ret(ctx, x - w / 2 - 4, y + i * 8 - 4, w + 8, 16, '#0b0e1c')
  }
  for (let i = 0; i < 5; i++) {
    const w = (5 - i) * 8
    ret(ctx, x - w / 2, y + i * 8, w, 8, cor)
  }
}

export interface OpcoesDoFutebol {
  meus: CoresMini
  /** Boneco de quem comanda o Gelo (partida ao vivo). */
  doGelo?: CoresMini
  /** Equipe de quem olha, para marcar o jogador comandado. */
  minhaEquipe?: Equipe
  /** Campo visto ao contrário (quem joga de Gelo ataca para a direita da tela). */
  espelhar?: boolean
  /** Nomes dos jogadores de cada equipe, na ordem da formação. */
  nomes?: Partial<Record<Equipe, readonly string[]>>
  /** Nomes das equipes no placar. */
  equipes?: Partial<Record<Equipe, string>>
}

function mm(restante: number) {
  const s = Math.ceil(restante)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function desenharCenaDoFutebol(ctx: Contexto, e: Estado, arte: ArteDoFutebol, o: OpcoesDoFutebol) {
  const { meus, doGelo, minhaEquipe = 'sol', espelhar = false, nomes, equipes } = o
  const t = e.tempo
  ctx.imageSmoothingEnabled = false
  ctx.textAlign = 'left'
  if (arte.fundo) {
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(arte.fundo, 0, 0, LARGURA_FUTEBOL, ALTURA_FUTEBOL)
    ctx.imageSmoothingEnabled = false
  } else {
    ret(ctx, 0, 0, LARGURA_FUTEBOL, ALTURA_FUTEBOL, '#12102e')
  }
  estrelasPassando(ctx, t)

  // quem está com a bola: o mais perto dela, se estiver ao alcance
  let dono = -1
  let menor = Infinity
  e.jogadores.forEach((j, i) => {
    const d = Math.hypot(j.x - e.bola.x, j.y - e.bola.y)
    if (d < menor) {
      menor = d
      dono = i
    }
  })
  if (menor > ALCANCE_DA_BOLA) dono = -1

  // jogadores de trás para a frente
  const nomeDe = (equipe: Equipe, ordem: number) => (nomes?.[equipe] ?? NOMES_PADRAO[equipe])[ordem] ?? ''
  const ordem = e.jogadores.map((j, i) => ({ j, i })).sort((a, b) => a.j.y - b.j.y)
  let outro = 0
  for (const { j, i } of ordem) {
    const [x, y] = noCampo(j.x, j.y, espelhar)
    const longe = j.y < CAMPO.altura * 0.4
    const esc = longe ? 4 : 5
    const meuAlvo = j.equipe === 'sol' ? i === e.controlado : !!doGelo && i === e.controladoGelo
    const controlado = j.equipe === minhaEquipe && meuAlvo
    const base = j.equipe === 'sol' && meuAlvo ? meus : j.equipe === 'gelo' && meuAlvo && doGelo ? doGelo : null
    const cores: CoresMini = base ? { ...base, camisa: COR_EQUIPE[j.equipe], detalhe: COR_EQUIPE[j.equipe] } : { ...(OUTROS[outro++ % OUTROS.length] as CoresMini), camisa: COR_EQUIPE[j.equipe], detalhe: COR_EQUIPE[j.equipe] }
    const mexendo = Math.abs(j.vx) + Math.abs(j.vy) > 1
    const quadro = mexendo ? ((Math.floor(t * 8) % 2) + 1 as 1 | 2) : 0
    let dir: 'direita' | 'esquerda' | 'cima' | 'baixo' = Math.abs(j.vx) > Math.abs(j.vy) ? (j.vx > 0 ? 'direita' : 'esquerda') : j.fy < 0 && j.vy < 0 ? 'cima' : j.fy > 0 || j.vy > 0 ? 'baixo' : j.fx >= 0 ? 'direita' : 'esquerda'
    if (espelhar && (dir === 'direita' || dir === 'esquerda')) dir = dir === 'direita' ? 'esquerda' : 'direita'

    const comBola = i === dono
    // sombra e anel redondinho no chão
    ctx.fillStyle = 'rgba(10,40,25,0.5)'
    ctx.beginPath()
    ctx.ellipse(x, y + 4, esc * 6.5, esc * 2, 0, 0, Math.PI * 2)
    ctx.fill()
    if (comBola || controlado) {
      const cor = controlado ? '#a5f3fc' : COR_EQUIPE[j.equipe]
      anel(ctx, x, y + 4, esc * 8.5, esc * 3, 'rgba(8,10,28,0.7)', comBola ? 14 : 10)
      anel(ctx, x, y + 4, esc * 8.5, esc * 3, cor, comBola ? 8 : 5)
    }
    const sprite = miniBonecoPixels(cores, dir, quadro)
    desenharPixels(ctx, sprite, x - (sprite[0]!.length * esc) / 2, y - sprite.length * esc + 8, esc)
    const topo = y - sprite.length * esc
    if (controlado) seta(ctx, x, topo - 92 + Math.round(Math.sin(t * 6) * 6), '#a5f3fc')
    const ordemNaEquipe = e.jogadores.filter((q, k) => q.equipe === j.equipe && k <= i).length - 1
    const nome = nomeDe(j.equipe, ordemNaEquipe)
    if (nome) etiqueta(ctx, nome, x, topo - (controlado ? 6 : 14), controlado ? '#a5f3fc' : '#ffffff')
  }

  // bola com sombra e rastro
  const [bx, by] = noCampo(e.bola.x, e.bola.y, espelhar)
  const v = Math.hypot(e.bola.vx, e.bola.vy)
  const sinal = espelhar ? -1 : 1
  if (v > 40) for (let k = 1; k <= 4; k++) ret(ctx, bx - sinal * (e.bola.vx / v) * k * 20 - 8, by - 16 - (e.bola.vy / v) * k * 12, 16 - k * 2, 12 - k * 2, `rgba(165,243,252,${0.55 - k * 0.11})`)
  ctx.fillStyle = 'rgba(10,40,25,0.55)'
  ctx.beginPath()
  ctx.ellipse(bx, by + 2, 22, 7, 0, 0, Math.PI * 2)
  ctx.fill()
  const bola = spriteDaGrade(BOLA_GRADE, PALETAS.bola)
  ctx.drawImage(bola, bx - bola.width * 2, by - bola.height * 4 + 2, bola.width * 4, bola.height * 4)

  // placar chanfrado (a mesma peça da grade 480×270, ampliada 4×)
  ctx.save()
  ctx.scale(Z, Z)
  const w = 190
  const x0 = (LARGURA_FUTEBOL / Z - w) / 2
  moldura(ctx, x0, 6, w, 38)
  ctx.textBaseline = 'top'
  ctx.font = '10px "Press Start 2P", monospace'
  ctx.fillStyle = COR_EQUIPE.sol
  ctx.textAlign = 'left'
  ctx.fillText((equipes?.sol ?? 'SOL').toUpperCase().slice(0, 8), x0 + 14, 14)
  ctx.fillStyle = COR_EQUIPE.gelo
  ctx.textAlign = 'right'
  ctx.fillText((equipes?.gelo ?? 'GELO').toUpperCase().slice(0, 8), x0 + w - 14, 14)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.fillText(`${e.sol}  ${e.gelo}`, x0 + w / 2, 14)
  ctx.fillStyle = '#ffe9a8'
  ctx.fillText(mm(e.restante), x0 + w / 2, 29)
  ctx.textAlign = 'left'
  if (e.aviso) {
    ctx.font = '8px "Press Start 2P", monospace'
    ctx.fillStyle = '#ffffff'
    ctx.fillText(e.aviso, 10, 254)
  }
  ctx.restore()
}
