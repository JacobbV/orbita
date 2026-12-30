// Arte da Corrida Orbital, toda desenhada por código (veja LICENCA-ARTE.md).
// Pista em perspectiva: cada linha da tela abaixo do horizonte é uma distância.
import { CARROS, curvaEm, giroEm, idDaPista, pistaDoNivel, pontoDoMapa, RECUO_DA_CAMERA, type CarroDaCorrida, type CorDoCarro, type Estado, type ModeloDoCarro, type Pista, type PistaId } from '../../corrida'
import { sorteioComSemente, type NivelDoJogo } from '../../jogos'

import { CONTORNO, CORES_DO_CARRO, linha, poligono, ret, tela, type G } from './corridaPincel'
import { ladoDoModelo, trasDoModelo } from './corridaVeiculos'

export { CORES_DO_CARRO }

// -----------------------------------------------------------------------------
// Carros
// -----------------------------------------------------------------------------
export function carroDeTras(cor: CorDoCarro, fogo = false, inclina = 0, modelo: ModeloDoCarro = 'esportivo'): HTMLCanvasElement {
  const base = modelo === 'esportivo' ? esportivoDeTras(cor, fogo) : trasDoModelo(modelo, cor, fogo)
  if (!inclina) return base
  // Na curva a parte de cima do carro pende para o lado.
  const alto = base.height
  return tela(64, alto, (g) => {
    for (let y = 0; y < alto; y++) g.drawImage(base, 0, y, 64, 1, y < alto / 6 ? inclina * 3 : y < alto * 0.3 ? inclina * 2 : y < alto * 0.42 ? inclina : 0, y, 64, 1)
  })
}

function esportivoDeTras(cor: CorDoCarro, fogo: boolean): HTMLCanvasElement {
  const [l, m, d, k] = CORES_DO_CARRO[cor]
  return tela(64, 48, (g) => {
    poligono(g, CONTORNO, [[17, 7], [47, 7], [53, 18], [61, 21], [63, 34], [1, 34], [3, 21], [11, 18]])
    ret(g, CONTORNO, 4, 2, 56, 5)
    for (const x of [10, 49]) ret(g, CONTORNO, x, 6, 5, 10)
    for (const x of [2, 49]) {
      ret(g, CONTORNO, x, 24, 13, 17)
      ret(g, '#23273f', x + 2, 27, 9, 12)
      for (let y = 28; y < 39; y += 3) ret(g, '#3b4166', x + 2, y, 9, 1)
    }
    poligono(g, m, [[18, 8], [46, 8], [52, 19], [12, 19]])
    ret(g, l, 19, 8, 26, 1)
    poligono(g, '#141a3a', [[20, 10], [44, 10], [48, 18], [16, 18]])
    poligono(g, '#33407c', [[22, 11], [31, 11], [27, 17], [19, 17]])
    ret(g, '#5b6cb8', 35, 11, 2, 1)
    poligono(g, m, [[12, 19], [52, 19], [60, 22], [61, 30], [3, 30], [4, 22]])
    poligono(g, l, [[12, 19], [52, 19], [55, 20], [9, 20]])
    ret(g, d, 3, 27, 58, 4)
    ret(g, k, 10, 31, 44, 5)
    ret(g, CONTORNO, 10, 36, 44, 1)
    ret(g, l, 5, 3, 54, 1)
    ret(g, m, 5, 4, 54, 2)
    ret(g, d, 5, 5, 54, 1)
    ret(g, d, 11, 7, 3, 9)
    ret(g, d, 50, 7, 3, 9)
    for (const x of [6, 44]) {
      ret(g, CONTORNO, x, 22, 14, 5)
      ret(g, '#ff3b4e', x + 1, 23, 12, 3)
      ret(g, '#ffb0a8', x === 6 ? 8 : 52, 23, 4, 1)
    }
    ret(g, CONTORNO, 25, 22, 14, 6)
    ret(g, '#e5e7f5', 26, 23, 12, 4)
    ret(g, '#5b6cb8', 28, 24, 3, 2)
    ret(g, '#5b6cb8', 33, 24, 3, 2)
    for (const x of [19, 37]) {
      ret(g, CONTORNO, x, 31, 8, 6)
      ret(g, '#8a91b8', x + 1, 32, 6, 4)
      ret(g, fogo ? '#7de8f8' : '#23273f', x + 2, 33, 4, 2)
      if (fogo) {
        poligono(g, '#22d3ee', [[x + 1, 36], [x + 7, 36], [x + 4, 47]])
        poligono(g, '#e8fdff', [[x + 2, 36], [x + 6, 36], [x + 4, 42]])
      }
    }
  })
}

export function carroDeLado(cor: CorDoCarro, modelo: ModeloDoCarro = 'esportivo'): HTMLCanvasElement {
  if (modelo !== 'esportivo') return ladoDoModelo(modelo, cor)
  const [l, m, d, k] = CORES_DO_CARRO[cor]
  return tela(100, 36, (g) => {
    poligono(g, CONTORNO, [[1, 12], [4, 3], [14, 3], [15, 10], [28, 9], [40, 1], [60, 1], [73, 11], [92, 15], [99, 21], [98, 29], [2, 29]])
    poligono(g, m, [[3, 13], [29, 11], [41, 3], [59, 3], [72, 13], [91, 17], [97, 22], [96, 27], [4, 27]])
    poligono(g, l, [[3, 13], [29, 11], [41, 3], [59, 3], [61, 5], [42, 5], [31, 13], [4, 15]])
    ret(g, d, 4, 23, 92, 4)
    ret(g, k, 24, 27, 48, 2)
    ret(g, m, 5, 4, 8, 2)
    ret(g, l, 5, 4, 8, 1)
    ret(g, d, 8, 6, 3, 7)
    poligono(g, '#141a3a', [[34, 12], [43, 6], [50, 6], [50, 12]])
    poligono(g, '#141a3a', [[52, 6], [58, 6], [67, 12], [52, 12]])
    poligono(g, '#4a5aa8', [[40, 9], [44, 6], [47, 6], [42, 11], [38, 11]])
    ret(g, CONTORNO, 51, 13, 1, 11)
    ret(g, '#ffffff', 30, 17, 38, 2)
    ret(g, l, 72, 16, 14, 1)
    ret(g, '#fff3b0', 91, 19, 5, 3)
    ret(g, '#ff3b4e', 3, 17, 3, 4)
    ret(g, '#8a91b8', 0, 23, 4, 3)
    for (const x of [20, 79])
      for (let y = -9; y <= 9; y++)
        for (let q = -9; q <= 9; q++) {
          const r = Math.hypot(q, y)
          if (r < 9.4) ret(g, r > 7.6 ? CONTORNO : r > 5 ? '#2b3050' : r > 3.6 ? '#8a91b8' : r > 1.5 ? '#cfd4ea' : d, x + q, 26 + y, 1, 1)
        }
  })
}

// -----------------------------------------------------------------------------
// Fundo: uma volta completa do horizonte, que gira nas curvas sem emenda
// -----------------------------------------------------------------------------
const FUNDO = 960
interface Tema {
  ceu: readonly string[]
  planeta: readonly string[]
  chao: readonly [string, string]
  horizonte: 'cidade' | 'cristais' | 'rochas'
  cristais: readonly CorDoCarro[]
}
const ROSA = ['#fbd0e4', '#f472b6', '#cf519a', '#9c3a86', '#642a6c', '#3a1c50']
export const TEMAS: Record<PistaId, Tema> = {
  saturno: {
    ceu: ['#070918', '#0b0e24', '#120f33', '#1c1445', '#2a1a5a', '#3f226b', '#5c2b78', '#7d357f'],
    planeta: ROSA,
    chao: ['#2b1b56', '#241649'],
    horizonte: 'cidade',
    cristais: ['nebulosa', 'ciano', 'plasma'],
  },
  cristais: {
    ceu: ['#060a18', '#081326', '#0b1c36', '#0e2947', '#123a59', '#174d68', '#1f6474', '#2b7c7c'],
    planeta: ['#e9e0ff', '#c4b0ff', '#a78bfa', '#7c5fd6', '#523a9e', '#30215f'],
    chao: ['#14304a', '#11283f'],
    horizonte: 'cristais',
    cristais: ['ciano', 'verde', 'nebulosa'],
  },
  asteroides: {
    ceu: ['#0a0714', '#150a1f', '#22102b', '#331634', '#4a1d3b', '#66273f', '#863540', '#a34a42'],
    planeta: ['#fff0c2', '#fbd05a', '#e89a2c', '#b8661f', '#7a3a22', '#46201f'],
    chao: ['#3b2036', '#321a2e'],
    horizonte: 'rochas',
    cristais: ['estrela', 'plasma', 'branco'],
  },
  orion: {
    ceu: ['#08061a', '#100b2e', '#1b1147', '#2b1761', '#41207a', '#5b2c8c', '#7a3d98', '#9d55a0'],
    planeta: ['#d8f8ff', '#7de8f8', '#22d3ee', '#1493b8', '#0c5673', '#08344a'],
    chao: ['#32195e', '#291350'],
    horizonte: 'cristais',
    cristais: ['plasma', 'nebulosa', 'ciano'],
  },
  gelo: {
    ceu: ['#050a18', '#0a1630', '#102649', '#193a64', '#27527f', '#3b6e99', '#5a8fb2', '#86b4ca'],
    planeta: ['#ffffff', '#e5e7f5', '#cfd4ea', '#8a91b8', '#4a5079', '#2b3050'],
    chao: ['#b7cfe6', '#a3bedb'],
    horizonte: 'rochas',
    cristais: ['ciano', 'branco', 'ciano'],
  },
  buraco: {
    ceu: ['#000000', '#05030a', '#0b0614', '#140a1f', '#1f0d2a', '#2e0f33', '#43113a', '#5c1640'],
    planeta: ['#3a1c50', '#241033', '#12081c', '#08040d', '#000000', '#000000'],
    chao: ['#1d1030', '#170c27'],
    horizonte: 'rochas',
    cristais: ['plasma', 'nebulosa', 'estrela'],
  },
}

function planeta(g: G, px: number, py: number, pr: number, cores: readonly string[]) {
  const anel = (frente: boolean) => {
    for (let a = 0; a < 900; a++) {
      const th = (a / 900) * Math.PI * 2
      const s = Math.sin(th)
      if (s > 0 !== frente) continue
      for (let k = 0; k < 7; k++) {
        const r = pr * (1.45 + k * 0.05)
        const x = Math.cos(th) * r
        const y = s * r * 0.22
        ret(g, k === 3 ? '#7a4a1c' : k < 3 ? '#fbbf24' : '#c27d0e', px + x * 0.96 + y * 0.25, py + y * 0.96 - x * 0.25, 1, 1)
      }
    }
  }
  anel(false)
  for (let y = -pr; y <= pr; y++)
    for (let x = -pr; x <= pr; x++) {
      if (x * x + y * y >= pr * pr) continue
      const luz = ((x * 0.6 + y * 0.8) / pr) * 2.4 + 2.3 + Math.sin(y * 0.42 + x * 0.05) * 0.45 + ((x + y) & 1 ? 0.25 : 0)
      ret(g, cores[Math.max(0, Math.min(5, Math.floor(luz)))]!, px + x, py + y, 1, 1)
    }
  anel(true)
}

function cristal(g: G, x: number, y: number, s: number, cor: CorDoCarro) {
  const [l, m, d] = CORES_DO_CARRO[cor]
  poligono(g, CONTORNO, [[x - 6 * s, y + 1], [x - 5 * s, y - 9 * s], [x - s, y - 20 * s], [x + 3 * s, y - 10 * s], [x + 7 * s, y - 13 * s], [x + 8 * s, y + 1]])
  poligono(g, m, [[x - 5 * s + 1, y], [x - 4 * s, y - 8 * s], [x - s, y - 18 * s], [x - s, y]])
  poligono(g, d, [[x - s, y], [x - s, y - 18 * s], [x + 2 * s, y - 9 * s], [x + 2 * s, y]])
  poligono(g, l, [[x + 3 * s, y], [x + 3 * s, y - 8 * s], [x + 6 * s, y - 11 * s], [x + 5 * s, y]])
  poligono(g, d, [[x + 5 * s, y], [x + 6 * s, y - 11 * s], [x + 7 * s, y]])
}

function pedra(g: G, x: number, y: number, r: number) {
  poligono(g, CONTORNO, [[x - r - 1, y + 1], [x - r, y - r], [x - r * 0.4, y - r * 1.6 - 1], [x + r * 0.5, y - r * 1.4 - 1], [x + r + 1, y - r * 0.6], [x + r + 1, y + 1]])
  poligono(g, '#8d7f9c', [[x - r, y], [x - r + 1, y - r + 1], [x - r * 0.4, y - r * 1.6], [x + r * 0.5, y - r * 1.4], [x + r, y - r * 0.6], [x + r, y]])
  poligono(g, '#5c5070', [[x, y], [x + r * 0.2, y - r * 0.7], [x + r * 0.5, y - r * 1.4], [x + r, y - r * 0.6], [x + r, y]])
  poligono(g, '#bdb1c9', [[x - r + 2, y - r + 1], [x - r * 0.4, y - r * 1.6 + 1], [x, y - r * 1.4], [x - r * 0.5, y - r]])
  ret(g, '#453a58', x - r * 0.5, y - r * 0.6, r * 0.4, r * 0.3)
}

/** Faixa do céu com o horizonte, `alto` pixels de altura. */
function criarFundo(onde: PistaId | NivelDoJogo, alto: number): HTMLCanvasElement {
  const t = TEMAS[idDaPista(onde)]
  const s = sorteioComSemente(11)
  return tela(FUNDO, alto, (g) => {
    for (let y = 0; y < alto; y++) {
      const v = Math.pow(y / alto, 1.5) * (t.ceu.length - 1)
      const i = Math.floor(v)
      const resto = v - i
      ret(g, t.ceu[i]!, 0, y, FUNDO, 1)
      const cor = t.ceu[Math.min(t.ceu.length - 1, i + 1)]!
      for (let x = 0; x < FUNDO; x++) if (resto > (y & 1 ? (x & 1 ? 0.37 : 0.87) : x & 1 ? 0.62 : 0.12)) ret(g, cor, x, y, 1, 1)
    }
    for (let i = 0; i < (FUNDO * alto) / 330; i++) {
      const x = Math.floor(s() * (FUNDO - 2)) + 1
      const y = Math.floor(s() * alto * 0.85)
      ret(g, s() < 0.25 ? '#ffffff' : s() < 0.5 ? '#8f9be0' : '#5a62a5', x, y, 1, 1)
      if (s() < 0.05) {
        ret(g, '#7de8f8', x - 1, y, 3, 1)
        ret(g, '#7de8f8', x, y - 1, 1, 3)
        ret(g, '#ffffff', x, y, 1, 1)
      }
    }
    planeta(g, 330, Math.round(alto * 0.46), Math.round(alto * 0.21), t.planeta)
    planeta(g, 800, Math.round(alto * 0.36), Math.round(alto * 0.1), t.planeta)
    const base = '#170f38'
    if (t.horizonte === 'cidade') {
      let x = 0
      while (x < FUNDO) {
        const w = Math.min(FUNDO - x, 5 + Math.floor(s() * 14))
        const a = Math.floor(6 + s() * 26 * (0.5 + 0.5 * Math.sin(x / 60)))
        ret(g, base, x, alto - a, w, a)
        if (s() < 0.4) ret(g, base, x + w / 2, alto - a - 6, 1, 6)
        for (let y = alto - a + 2; y < alto - 1; y += 3)
          for (let q = x + 1; q < x + w - 1; q += 2) if (s() < 0.32) ret(g, s() < 0.5 ? '#fbbf24' : '#22d3ee', q, y, 1, 1)
        x += w
      }
    } else {
      const cristais = t.horizonte === 'cristais'
      const escuro = cristais ? '#0b2138' : '#241022'
      const claro = cristais ? '#1c5a78' : '#5a2a3a'
      for (let x = 14; x < FUNDO - 14; x += 9 + s() * 16) {
        const a = 10 + s() * (cristais ? 34 : 20)
        const w = cristais ? 4 + s() * 6 : 10 + s() * 12
        const topo = x + (s() - 0.5) * w
        poligono(g, escuro, [[x - w, alto], [topo, alto - a], [x + w, alto]])
        linha(g, claro, topo, alto - a, x - w * 0.8, alto - a * 0.15)
      }
      if (!cristais) for (let i = 0; i < 16; i++) pedra(g, 20 + s() * (FUNDO - 40), 12 + s() * alto * 0.55, 2 + Math.floor(s() * 5))
    }
  })
}

// -----------------------------------------------------------------------------
// Cena da corrida
// -----------------------------------------------------------------------------
export interface ArteDaCorrida {
  pista: PistaId
  fundo: HTMLCanvasElement
  carros: Record<CorDoCarro, HTMLCanvasElement>
  meu: Record<'reto' | 'esquerda' | 'direita', readonly [HTMLCanvasElement, HTMLCanvasElement]>
  cristais: HTMLCanvasElement[]
  pedra: HTMLCanvasElement
  pedraDoLado: HTMLCanvasElement
  moeda: HTMLCanvasElement
  placas: Record<'esquerda' | 'direita', HTMLCanvasElement>
}

function placa(dir: 1 | -1) {
  return tela(28, 32, (g) => {
    ret(g, CONTORNO, 12, 18, 3, 14)
    ret(g, CONTORNO, 0, 0, 28, 19)
    ret(g, '#fbbf24', 1, 1, 26, 17)
    for (const x of [6, 14])
      for (let i = 0; i < 11; i++) {
        const u = i < 6 ? i : 10 - i
        ret(g, CONTORNO, dir === 1 ? x + u : 24 - x - u, 4 + i, 4, 1)
      }
  })
}

export function criarArte(pista: PistaId, meu: CarroDaCorrida, horizonte: number): ArteDaCorrida {
  const carros = {} as Record<CorDoCarro, HTMLCanvasElement>
  for (const c of Object.keys(CORES_DO_CARRO) as CorDoCarro[]) carros[c] = carroDeTras(c)
  const par = (i: number) => [carroDeTras(meu.cor, false, i, meu.modelo), carroDeTras(meu.cor, true, i, meu.modelo)] as const
  return {
    pista,
    fundo: criarFundo(pista, horizonte),
    carros,
    meu: { reto: par(0), esquerda: par(-1), direita: par(1) },
    cristais: TEMAS[pista].cristais.map((c) => tela(32, 44, (g) => cristal(g, 13, 42, 2, c))),
    pedra: tela(28, 24, (g) => pedra(g, 14, 22, 12)),
    pedraDoLado: tela(44, 36, (g) => pedra(g, 22, 34, 20)),
    moeda: tela(11, 11, (g) => {
      for (let a = -5; a <= 5; a++)
        for (let b = -5; b <= 5; b++) {
          const q = a * a + b * b
          if (q <= 26) ret(g, q > 16 ? '#c27d0e' : a < 0 && b < 0 ? '#fde68a' : '#fbbf24', 5 + a, 5 + b, 1, 1)
        }
    }),
    placas: { esquerda: placa(-1), direita: placa(1) },
  }
}

const MEIA_PISTA = 6 // metros
const ALCANCE = 260 // metros desenhados
const PERTO = 6.7 // distância da última linha da tela

export const horizonteDe = (alto: number) => Math.round(alto * 0.415)

export interface PosicaoNaTela {
  x: number
  y: number
}

/** Desenha o quadro e devolve onde fica o rival da frente (para o nome dele). */
export function desenharCorrida(g: G, W: number, H: number, e: Estado, arte: ArteDaCorrida, op: { volante: number; parado: boolean }): { nome: string; em: PosicaoNaTela } | null {
  const pista = pistaDoNivel(e.pista)
  const tema = TEMAS[e.pista]
  const hz = horizonteDe(H)
  const foco = Math.max(150, Math.min(250, W * 0.5))
  const chao = (H - hz) * PERTO // foco × altura da câmera
  const camera = e.eu.s - RECUO_DA_CAMERA
  const cameraX = e.eu.faixa * 0.8 * MEIA_PISTA

  // céu
  const giro = Math.round((giroEm(pista, e.eu.s) * FUNDO) % FUNDO)
  for (let x = -giro; x < W; x += FUNDO) g.drawImage(arte.fundo, x, 0)

  // desvio lateral acumulado da pista a cada 4 metros
  const desvios = desviosDaPista(pista, camera)
  const desvio = (z: number) => {
    const i = Math.min(desvios.length - 2, Math.floor(z / 4))
    const a = desvios[i]!
    return a + (desvios[i + 1]! - a) * (z / 4 - i)
  }
  const centro = (z: number) => W / 2 + (foco * (desvio(z) - cameraX)) / z
  const chaoEm = (z: number) => hz + chao / z

  for (let y = hz; y < H; y++) {
    const z = chao / (y - hz + 0.5)
    const s = camera + z
    const claro = Math.floor(s / 6) % 2 === 0
    ret(g, claro ? tema.chao[0] : tema.chao[1], 0, y, W, 1)
    if (z > ALCANCE * 1.6) continue
    const c = centro(Math.min(z, ALCANCE))
    const w = (foco * MEIA_PISTA) / z
    const borda = Math.max(1, w * 0.1)
    ret(g, claro ? '#f472b6' : '#e5e7f5', c - w - borda, y, 2 * (w + borda), 1)
    ret(g, claro ? '#262b4d' : '#22274a', c - w, y, 2 * w, 1)
    const neon = Math.max(1, w * 0.02)
    ret(g, '#22d3ee', c - w, y, neon, 1)
    ret(g, '#22d3ee', c + w - neon, y, neon, 1)
    if (claro) for (const f of [-1 / 3, 1 / 3]) ret(g, '#9ca3c7', c + w * f - w * 0.012, y, Math.max(1, w * 0.024), 1)
    // linha de largada quadriculada
    const naVolta = ((s % pista.metros) + pista.metros) % pista.metros
    if (naVolta < 4) for (let i = 0; i < 16; i++) ret(g, (i + (naVolta < 2 ? 0 : 1)) % 2 ? '#ffffff' : '#161b33', c - w + (i * w) / 8, y, w / 8 + 1, 1)
  }

  // tudo que fica em pé, do mais longe para o mais perto
  const coisas: Array<{ z: number; pintar: () => void }> = []
  const imagem = (img: HTMLCanvasElement, z: number, x: number, larguraM: number, sobe = 0) => {
    const w = (foco * larguraM) / z
    const h = (w * img.height) / img.width
    g.drawImage(img, Math.round(x - w / 2), Math.round(chaoEm(z) - h - (foco * sobe) / z), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)))
  }
  const lado = (z: number, faixa: number) => centro(z) + (foco * MEIA_PISTA * faixa) / z

  // enfeites da beira: sempre nos mesmos lugares da pista
  const DE = 16
  for (let i = Math.ceil((camera + PERTO) / DE); i * DE < camera + ALCANCE; i++) {
    const z = i * DE - camera
    const n = pista.metros / DE
    const k = ((i % Math.round(n)) + Math.round(n)) % Math.round(n)
    const acaso = (Math.imul(k + 7, 2654435761) >>> 0) / 4294967296
    const curva = curvaEm(pista, i * DE + 24)
    if (Math.abs(curva) > limiteDaPlaca(e.nivel) && k % 2 === 0) {
      const dir = curva > 0
      coisas.push({ z, pintar: () => imagem(arte.placas[dir ? 'direita' : 'esquerda'], z, lado(z, dir ? -1.42 : 1.42), 3) })
      continue
    }
    if (acaso < 0.25) continue
    const f = (k % 2 ? 1 : -1) * (1.6 + acaso * 1.4)
    const img = e.nivel === 'dificil' && k % 3 !== 0 ? arte.pedraDoLado : arte.cristais[k % arte.cristais.length]!
    coisas.push({ z, pintar: () => imagem(img, z, lado(z, f), 2.4 + acaso * 1.8) })
  }

  // pórtico da largada
  const inicio = (Math.floor(camera / pista.metros) + 1) * pista.metros - camera
  if (inicio > PERTO && inicio < ALCANCE) coisas.push({ z: inicio, pintar: () => portico(g, centro(inicio), (foco * MEIA_PISTA * 1.22) / inicio, chaoEm(inicio)) })

  const volta0 = Math.floor(camera / pista.metros)
  for (const volta of [volta0, volta0 + 1])
    pista.itens.forEach((it, i) => {
      const z = it.s + volta * pista.metros - camera
      if (z < PERTO || z > 170 || e.pegos.has(`${volta}:${i}`)) return
      const x = () => lado(z, it.faixa)
      if (it.tipo === 'moeda') coisas.push({ z, pintar: () => imagem(arte.moeda, z, x(), 1, 0.5 + (op.parado ? 0 : Math.sin(e.tempo * 5 + i) * 0.15)) })
      else if (it.tipo === 'pedra') coisas.push({ z, pintar: () => imagem(arte.pedra, z, x(), 2.6) })
      else coisas.push({ z: z + 3, pintar: () => setasDeTurbo(g, x(), chaoEm(z), (foco * MEIA_PISTA * 0.24) / z, op.parado ? 0 : Math.floor(e.tempo * 8) % 3) })
    })

  let daFrente: { nome: string; em: PosicaoNaTela } | null = null
  let menor = 90
  for (const r of e.rivais) {
    const z = r.s - camera
    if (z < PERTO || z > ALCANCE) continue
    const x = lado(z, r.faixa)
    const w = (foco * 2.85) / z
    coisas.push({
      z,
      pintar: () => {
        sombra(g, x, chaoEm(z), w)
        carroNaPista(g, arte.carros[r.cor], x, chaoEm(z), w)
      },
    })
    if (r.s > e.eu.s + 6 && z < menor) {
      menor = z
      daFrente = { nome: r.nome, em: { x, y: chaoEm(z) - w * 0.72 } }
    }
  }

  coisas.push({
    z: RECUO_DA_CAMERA,
    pintar: () => {
      const y = chaoEm(RECUO_DA_CAMERA)
      const x = lado(RECUO_DA_CAMERA, e.eu.faixa)
      const w = (foco * 2.85 * e.carro.largura) / RECUO_DA_CAMERA
      const machucado = e.tempo < e.protegidoAte
      if (machucado && !op.parado && Math.floor(e.tempo * 14) % 2) return
      sombra(g, x, y, w)
      const fogo = e.usandoTurbo || e.tempo < e.impulsoAte
      const treme = op.parado || e.eu.v < 5 ? 0 : Math.abs(e.eu.faixa) > 1.08 ? Math.floor(e.tempo * 30) % 3 : Math.floor(e.tempo * 12) % 2
      carroNaPista(g, arte.meu[op.volante < 0 ? 'esquerda' : op.volante > 0 ? 'direita' : 'reto'][fogo ? 1 : 0], x, y - treme, w)
    },
  })

  coisas.sort((a, b) => b.z - a.z)
  for (const c of coisas) c.pintar()

  // riscos de velocidade nas laterais
  if (!op.parado && e.eu.v > 45) {
    const forte = e.usandoTurbo || e.tempo < e.impulsoAte
    for (let i = 0; i < (forte ? 26 : 12); i++) {
      const fase = (e.tempo * (1.6 + (i % 5) * 0.3) + i * 0.37) % 1
      const a = ((i * 2.399) % (Math.PI * 2)) as number
      if (Math.abs(Math.cos(a)) < 0.55) continue
      const r = 0.42 + fase * 0.3
      const x = W / 2 + Math.cos(a) * W * r
      const y = hz + Math.sin(a) * H * r * 1.1
      linha(g, forte ? '#7de8f8' : '#8f9be0', x, y, x + Math.cos(a) * (10 + fase * 16), y + Math.sin(a) * (6 + fase * 9))
    }
  }
  return daFrente
}

const limiteDaPlaca = (nivel: NivelDoJogo) => (nivel === 'facil' ? 0.0055 : 0.0075)

function desviosDaPista(p: Pista, camera: number): number[] {
  const o: number[] = []
  let x = 0
  let inclinacao = 0
  // Começa no meio do trecho atual para a curva entrar sem tranco.
  for (let z = 0; z <= ALCANCE + 8; z += 4) {
    o.push(x)
    const s = camera + z
    const t = (((s % 4) + 4) % 4) / 4
    inclinacao += (curvaEm(p, s) * (1 - t) + curvaEm(p, s + 4) * t) * 4
    x += inclinacao * 4
  }
  return o
}

function carroNaPista(g: G, img: HTMLCanvasElement, x: number, y: number, w: number) {
  const h = (w * img.height) / img.width
  g.drawImage(img, Math.round(x - w / 2), Math.round(y - h * 0.85), Math.max(2, Math.round(w)), Math.max(2, Math.round(h)))
}

function sombra(g: G, x: number, y: number, w: number) {
  for (let i = -2; i <= 2; i++) ret(g, '#0d1026', x - w / 2 + Math.abs(i) * 2, y + i * Math.min(1, w / 40), w - Math.abs(i) * 4, 1)
}

function setasDeTurbo(g: G, x: number, y: number, w: number, fase: number) {
  for (let k = 0; k < 3; k++) {
    const yy = y - k * w * 0.32
    poligono(g, k === fase ? '#fff7d6' : '#fbbf24', [[x - w, yy], [x, yy - w * 0.3], [x + w, yy], [x + w, yy + w * 0.12], [x, yy - w * 0.16], [x - w, yy + w * 0.12]])
  }
}

function portico(g: G, x: number, w: number, y: number) {
  const h = w * 0.95
  const p = Math.max(2, w * 0.05)
  const q = Math.max(1, w * 0.07)
  for (const lado of [x - w, x + w]) {
    ret(g, CONTORNO, lado - p / 2 - 1, y - h, p + 2, h)
    ret(g, '#a78bfa', lado - p / 2, y - h, p, h)
  }
  ret(g, CONTORNO, x - w - p, y - h - 1, 2 * (w + p), q * 3 + 2)
  const n = Math.max(2, Math.round((2 * w) / q))
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) ret(g, (i + j) & 1 ? '#ffffff' : '#161b33', x - w + (i * 2 * w) / n, y - h + j * q, (2 * w) / n + 0.5, q + 0.5)
}

// -----------------------------------------------------------------------------
// Minimapa, garagem e pódio
// -----------------------------------------------------------------------------
export const MAPA = [120, 72] as const

export function desenharMapa(g: G, onde: PistaId | NivelDoJogo, cor: string, e?: Estado) {
  const p = pistaDoNivel(onde)
  g.clearRect(0, 0, MAPA[0], MAPA[1])
  for (const [x, y] of p.caminho) ret(g, cor, x - 2, y - 2, 5, 5)
  for (const [x, y] of p.caminho) ret(g, '#262b4d', x - 1, y - 1, 3, 3)
  const [lx, ly] = p.caminho[0]!
  for (let i = 0; i < 4; i++) ret(g, i % 2 ? '#ffffff' : '#0b0e1f', lx - 4 + i * 2, ly, 2, 3)
  if (!e) return
  for (const q of [...e.rivais, e.eu]) {
    const [x, y] = pontoDoMapa(p, q.s)
    const r = q === e.eu ? 3 : 2
    ret(g, CONTORNO, x - r - 1, y - r - 1, 2 * r + 3, 2 * r + 3)
    ret(g, CORES_DO_CARRO[q.cor][1], x - r, y - r, 2 * r + 1, 2 * r + 1)
  }
}

/** Chão em grade com o céu da pista: fundo da garagem e do pódio. */
export function desenharSalao(g: G, W: number, H: number, hz: number, onde: PistaId | NivelDoJogo, planetaX: number) {
  const fundo = criarFundo(onde, hz)
  // o planeta grande fica em x = 330 no fundo
  for (const x of [planetaX - 330, planetaX - 330 - FUNDO]) g.drawImage(fundo, x, 0)
  const [claro, escuro] = TEMAS[idDaPista(onde)].chao
  ret(g, escuro, 0, hz, W, H - hz)
  for (let y = hz; y < H; y += 1 + Math.floor((y - hz) / 6)) ret(g, claro, 0, y, W, 1)
  for (let i = -20; i <= 20; i++) linha(g, claro, W / 2 + i * 12, hz, W / 2 + i * 70, H)
}

export const PLATAFORMA = [220, 104] as const
export function desenharPlataforma(g: G, cor: CorDoCarro, modelo: ModeloDoCarro = 'esportivo') {
  const [W, H] = PLATAFORMA
  g.clearRect(0, 0, W, H)
  const elipse = (ry: number, rx: number, cy: number, c: string) => {
    for (let y = -ry; y <= ry; y++) {
      const w = Math.sqrt(1 - (y * y) / (ry * ry + 1)) * rx
      ret(g, c, W / 2 - w, cy + y, 2 * w, 1)
    }
  }
  elipse(18, 106, 82, '#22d3ee')
  elipse(16, 103, 82, '#1a2044')
  elipse(10, 82, 83, '#10142e')
  const img = carroDeLado(cor, modelo)
  const alto = (170 * img.height) / img.width
  g.drawImage(img, W / 2 - 85, 83 - alto, 170, alto)
}

export const PODIO = [276, 270] as const
export function desenharPodio(g: G, onde: PistaId | NivelDoJogo, tres: readonly { cor: CorDoCarro; modelo?: ModeloDoCarro | undefined }[]) {
  const [W, H] = PODIO
  desenharSalao(g, W, H, 140, onde, 212)
  const s = sorteioComSemente(33)
  for (let i = 0; i < 90; i++) ret(g, CORES_DO_CARRO[CARROS[i % 5]!.cor][1], s() * W, s() * 150, 2, 1 + (i % 2) * 2)
  const degrau = (x: number, w: number, y: number, cor: CorDoCarro) => {
    const [l, m, d] = CORES_DO_CARRO[cor]
    ret(g, CONTORNO, x - 1, y - 1, w + 2, 262 - y)
    ret(g, m, x, y, w, 259 - y)
    ret(g, l, x, y, w, 3)
    ret(g, d, x + w - 4, y + 3, 4, 256 - y)
  }
  degrau(16, 74, 196, 'branco')
  degrau(90, 90, 170, 'estrela')
  degrau(180, 76, 210, 'nebulosa')
  const parado = (quem: (typeof tres)[number] | undefined, x: number, base: number, w: number) => {
    if (!quem) return
    const img = carroDeLado(quem.cor, quem.modelo)
    const h = (w * img.height) / img.width
    g.drawImage(img, x, base - h, w, h)
  }
  parado(tres[1], 9, 197, 80)
  parado(tres[2], 181, 211, 80)
  parado(tres[0], 85, 173, 100)
}
