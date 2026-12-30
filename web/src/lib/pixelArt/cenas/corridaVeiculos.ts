// Os outros modelos da Corrida Orbital, vistos por trás e de lado. Arte original, por código.
import type { CorDoCarro, ModeloDoCarro } from '../../corrida'
import { CONTORNO, CORES_DO_CARRO, poligono, ret, tela, type G, type P } from './corridaPincel'

type Modelo = Exclude<ModeloDoCarro, 'esportivo'>

const VIDRO = '#141a3a'
const BRILHO = '#4a5aa8'

/** Retângulo com contorno. */
function caixa(g: G, cor: string, x: number, y: number, w: number, h: number) {
  ret(g, CONTORNO, x - 1, y - 1, w + 2, h + 2)
  ret(g, cor, x, y, w, h)
}

/** Polígono com contorno de um pixel. */
function chapa(g: G, cor: string, pontos: readonly P[]) {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) poligono(g, CONTORNO, pontos.map(([x, y]) => [x + dx, y + dy] as const))
  poligono(g, cor, pontos)
}

function pneu(g: G, x: number, y: number, w: number, h: number) {
  ret(g, CONTORNO, x, y, w, h)
  ret(g, '#23273f', x + 2, y + 2, w - 4, h - 4)
  for (let v = y + 3; v < y + h - 2; v += 3) ret(g, '#3b4166', x + 2, v, w - 4, 1)
}

function lanterna(g: G, x: number, y: number, w: number, h: number) {
  caixa(g, '#ff3b4e', x, y, w, h)
  ret(g, '#ffb0a8', x + 1, y, Math.max(1, w - 3), 1)
}

function placa(g: G, x: number, y: number) {
  caixa(g, '#e5e7f5', x, y, 12, 4)
  ret(g, '#5b6cb8', x + 2, y + 1, 3, 2)
  ret(g, '#5b6cb8', x + 7, y + 1, 3, 2)
}

function escape(g: G, x: number, y: number, fogo: boolean) {
  caixa(g, '#8a91b8', x, y, 5, 3)
  ret(g, fogo ? '#7de8f8' : '#23273f', x + 1, y + 1, 3, 1)
  if (!fogo) return
  poligono(g, '#22d3ee', [[x - 1, y + 3], [x + 6, y + 3], [x + 2.5, y + 11]])
  poligono(g, '#e8fdff', [[x + 1, y + 3], [x + 4, y + 3], [x + 2.5, y + 7]])
}

const ALTURA_DE_TRAS: Record<Modelo, number> = { hatch: 48, sedan: 48, baixo: 48, caminhao: 62, carreta: 70, bigfoot: 60 }

export function trasDoModelo(modelo: Modelo, cor: CorDoCarro, fogo: boolean): HTMLCanvasElement {
  const [l, m, d, k] = CORES_DO_CARRO[cor]
  return tela(64, ALTURA_DE_TRAS[modelo], (g) => {
    if (modelo === 'hatch') {
      pneu(g, 7, 27, 11, 14)
      pneu(g, 46, 27, 11, 14)
      chapa(g, m, [[18, 6], [46, 6], [51, 20], [55, 23], [55, 35], [9, 35], [9, 23], [13, 20]])
      ret(g, l, 19, 6, 26, 2)
      ret(g, d, 24, 3, 16, 3)
      poligono(g, VIDRO, [[20, 10], [44, 10], [47, 20], [17, 20]])
      poligono(g, BRILHO, [[22, 11], [30, 11], [26, 19], [19, 19]])
      ret(g, l, 10, 23, 44, 1)
      ret(g, d, 9, 30, 46, 3)
      ret(g, k, 12, 33, 40, 3)
      lanterna(g, 11, 21, 6, 8)
      lanterna(g, 47, 21, 6, 8)
      placa(g, 26, 25)
      escape(g, 39, 35, fogo)
    } else if (modelo === 'sedan') {
      pneu(g, 4, 27, 12, 14)
      pneu(g, 48, 27, 12, 14)
      chapa(g, m, [[21, 7], [43, 7], [49, 19], [58, 21], [59, 35], [5, 35], [6, 21], [15, 19]])
      ret(g, l, 22, 7, 20, 2)
      poligono(g, VIDRO, [[22, 10], [42, 10], [46, 18], [18, 18]])
      poligono(g, BRILHO, [[24, 11], [30, 11], [27, 17], [21, 17]])
      ret(g, l, 7, 21, 50, 2)
      ret(g, d, 6, 29, 52, 3)
      ret(g, k, 9, 32, 46, 4)
      lanterna(g, 8, 24, 12, 3)
      lanterna(g, 44, 24, 12, 3)
      placa(g, 26, 24)
      escape(g, 14, 35, fogo)
      escape(g, 45, 35, fogo)
    } else if (modelo === 'baixo') {
      pneu(g, 0, 28, 14, 13)
      pneu(g, 50, 28, 14, 13)
      caixa(g, d, 9, 14, 3, 10)
      caixa(g, d, 52, 14, 3, 10)
      caixa(g, m, 2, 11, 60, 4)
      ret(g, l, 2, 11, 60, 1)
      chapa(g, m, [[21, 17], [43, 17], [50, 24], [62, 27], [62, 35], [2, 35], [2, 27], [14, 24]])
      poligono(g, VIDRO, [[22, 19], [42, 19], [46, 24], [18, 24]])
      poligono(g, BRILHO, [[24, 20], [30, 20], [27, 23], [21, 23]])
      ret(g, l, 4, 27, 56, 1)
      ret(g, k, 8, 32, 48, 4)
      lanterna(g, 5, 29, 22, 2)
      lanterna(g, 37, 29, 22, 2)
      placa(g, 26, 28)
      for (const x of [17, 24, 35, 42]) escape(g, x, 35, fogo)
    } else if (modelo === 'caminhao') {
      pneu(g, 4, 36, 14, 17)
      pneu(g, 46, 36, 14, 17)
      // baú
      caixa(g, m, 7, 4, 50, 38)
      ret(g, l, 7, 4, 50, 3)
      ret(g, d, 53, 7, 4, 35)
      ret(g, CONTORNO, 31, 8, 2, 32)
      for (const x of [27, 35]) ret(g, '#e5e7f5', x, 20, 2, 9)
      for (const x of [13, 48]) ret(g, d, x, 8, 2, 32)
      caixa(g, '#8a91b8', 6, 44, 52, 4)
      lanterna(g, 8, 45, 9, 2)
      lanterna(g, 47, 45, 9, 2)
      placa(g, 26, 44)
      escape(g, 19, 49, fogo)
    } else if (modelo === 'carreta') {
      pneu(g, 2, 44, 16, 16)
      pneu(g, 46, 44, 16, 16)
      caixa(g, '#cfd4ea', 4, 3, 56, 46)
      ret(g, '#ffffff', 4, 3, 56, 3)
      for (let x = 9; x < 58; x += 7) ret(g, '#8a91b8', x, 6, 1, 40)
      ret(g, m, 4, 24, 56, 9)
      ret(g, l, 4, 24, 56, 2)
      ret(g, d, 4, 31, 56, 2)
      ret(g, CONTORNO, 31, 6, 2, 43)
      for (const x of [10, 20, 30, 41, 51]) ret(g, '#fbbf24', x, 4, 3, 1)
      caixa(g, '#4a5079', 5, 52, 54, 4)
      lanterna(g, 7, 53, 10, 2)
      lanterna(g, 47, 53, 10, 2)
      placa(g, 26, 52)
      escape(g, 20, 57, fogo)
      escape(g, 40, 57, fogo)
    } else {
      // Bigfoot: rodas enormes e carroceria lá em cima
      pneu(g, 0, 27, 19, 24)
      pneu(g, 45, 27, 19, 24)
      ret(g, '#8a91b8', 18, 35, 28, 3)
      ret(g, CONTORNO, 18, 38, 28, 1)
      for (const x of [21, 41]) caixa(g, '#fbbf24', x, 30, 2, 6)
      chapa(g, m, [[20, 4], [44, 4], [48, 15], [57, 17], [57, 29], [7, 29], [7, 17], [16, 15]])
      poligono(g, VIDRO, [[21, 6], [43, 6], [45, 14], [19, 14]])
      poligono(g, BRILHO, [[23, 7], [29, 7], [26, 13], [21, 13]])
      for (const x of [22, 30, 38]) caixa(g, '#fff3b0', x, 1, 4, 2)
      ret(g, l, 9, 17, 46, 2)
      ret(g, d, 7, 25, 50, 4)
      lanterna(g, 10, 20, 6, 5)
      lanterna(g, 48, 20, 6, 5)
      placa(g, 26, 21)
      escape(g, 30, 39, fogo)
    }
  })
}

function roda(g: G, cx: number, cy: number, r: number, centro: string) {
  for (let y = -Math.ceil(r); y <= r; y++)
    for (let x = -Math.ceil(r); x <= r; x++) {
      const q = Math.hypot(x, y)
      if (q < r + 0.4) ret(g, q > r - 1.4 ? CONTORNO : q > r * 0.55 ? '#2b3050' : q > r * 0.4 ? '#8a91b8' : q > r * 0.17 ? '#cfd4ea' : centro, cx + x, cy + y, 1, 1)
    }
}

const ALTURA_DE_LADO: Record<Modelo, number> = { hatch: 40, sedan: 36, baixo: 30, caminhao: 46, carreta: 46, bigfoot: 48 }

export function ladoDoModelo(modelo: Modelo, cor: CorDoCarro): HTMLCanvasElement {
  const [l, m, d, k] = CORES_DO_CARRO[cor]
  const H = ALTURA_DE_LADO[modelo]
  return tela(100, H, (g) => {
    if (modelo === 'hatch') {
      chapa(g, m, [[13, 16], [20, 3], [56, 3], [70, 16], [86, 20], [90, 24], [90, 33], [11, 33]])
      ret(g, l, 21, 3, 35, 2)
      poligono(g, VIDRO, [[20, 15], [24, 7], [39, 7], [39, 15]])
      poligono(g, VIDRO, [[42, 7], [54, 7], [64, 15], [42, 15]])
      poligono(g, BRILHO, [[45, 7], [50, 7], [44, 15], [41, 15]])
      ret(g, d, 12, 27, 77, 3)
      ret(g, CONTORNO, 41, 16, 1, 14)
      ret(g, l, 15, 18, 68, 1)
      ret(g, '#fff3b0', 85, 22, 4, 3)
      ret(g, '#ff3b4e', 12, 19, 3, 5)
      roda(g, 27, 31, 8, d)
      roda(g, 73, 31, 8, d)
    } else if (modelo === 'sedan') {
      chapa(g, m, [[3, 15], [22, 13], [33, 3], [62, 3], [74, 14], [95, 17], [98, 21], [98, 29], [2, 29]])
      ret(g, l, 34, 3, 28, 2)
      poligono(g, VIDRO, [[31, 13], [37, 6], [48, 6], [48, 13]])
      poligono(g, VIDRO, [[51, 6], [60, 6], [69, 13], [51, 13]])
      poligono(g, BRILHO, [[55, 6], [59, 6], [53, 13], [50, 13]])
      ret(g, l, 4, 16, 92, 1)
      ret(g, d, 3, 23, 94, 4)
      ret(g, CONTORNO, 49, 14, 1, 13)
      for (const x of [41, 58]) ret(g, '#e5e7f5', x, 17, 4, 1)
      ret(g, '#fff3b0', 93, 19, 4, 3)
      ret(g, '#ff3b4e', 3, 17, 4, 4)
      roda(g, 20, 27, 8, d)
      roda(g, 79, 27, 8, d)
    } else if (modelo === 'baixo') {
      caixa(g, d, 9, 6, 3, 9)
      caixa(g, m, 2, 4, 16, 3)
      chapa(g, m, [[3, 13], [30, 11], [45, 6], [58, 6], [74, 14], [96, 19], [99, 22], [99, 25], [2, 25]])
      poligono(g, VIDRO, [[37, 12], [46, 8], [56, 8], [68, 14]])
      poligono(g, BRILHO, [[47, 8], [51, 8], [45, 12], [42, 12]])
      ret(g, l, 4, 14, 70, 1)
      ret(g, k, 2, 22, 97, 2)
      ret(g, '#ffffff', 34, 18, 34, 1)
      ret(g, '#fff3b0', 92, 20, 5, 2)
      ret(g, '#ff3b4e', 3, 15, 3, 3)
      roda(g, 19, 22, 7.4, d)
      roda(g, 80, 22, 7.4, d)
    } else if (modelo === 'caminhao') {
      caixa(g, '#e5e7f5', 4, 3, 62, 29)
      ret(g, '#ffffff', 4, 3, 62, 2)
      ret(g, m, 4, 19, 62, 5)
      for (let x = 14; x < 64; x += 12) ret(g, '#cfd4ea', x, 6, 1, 12)
      chapa(g, m, [[69, 11], [85, 11], [95, 22], [96, 36], [69, 36]])
      poligono(g, VIDRO, [[73, 14], [84, 14], [91, 23], [73, 23]])
      poligono(g, BRILHO, [[76, 14], [80, 14], [76, 23], [73, 23]])
      ret(g, l, 70, 11, 15, 1)
      ret(g, d, 69, 30, 27, 4)
      ret(g, '#fff3b0', 92, 27, 4, 3)
      caixa(g, '#4a5079', 6, 34, 62, 3)
      roda(g, 19, 37, 8.4, m)
      roda(g, 39, 37, 8.4, m)
      roda(g, 82, 37, 8.4, m)
    } else if (modelo === 'carreta') {
      caixa(g, '#cfd4ea', 2, 3, 68, 30)
      ret(g, '#ffffff', 2, 3, 68, 2)
      for (let x = 8; x < 68; x += 7) ret(g, '#8a91b8', x, 6, 1, 26)
      ret(g, m, 2, 16, 68, 8)
      ret(g, l, 2, 16, 68, 2)
      caixa(g, '#4a5079', 3, 34, 90, 3)
      chapa(g, m, [[75, 6], [89, 6], [92, 17], [97, 20], [98, 36], [74, 36]])
      poligono(g, VIDRO, [[80, 10], [88, 10], [91, 18], [80, 18]])
      poligono(g, BRILHO, [[82, 10], [85, 10], [82, 18], [80, 18]])
      caixa(g, '#8a91b8', 72, 8, 2, 25)
      ret(g, d, 74, 30, 24, 4)
      ret(g, '#fff3b0', 94, 24, 3, 3)
      for (const x of [10, 23, 36, 75, 89]) roda(g, x, 39, 6.4, m)
    } else {
      chapa(g, m, [[10, 14], [36, 13], [42, 3], [63, 3], [72, 14], [90, 17], [93, 25], [10, 25]])
      ret(g, l, 43, 3, 19, 2)
      poligono(g, VIDRO, [[41, 13], [45, 6], [60, 6], [67, 13]])
      poligono(g, BRILHO, [[52, 6], [56, 6], [50, 13], [47, 13]])
      ret(g, l, 11, 15, 25, 1)
      ret(g, d, 10, 21, 83, 4)
      ret(g, '#fbbf24', 30, 17, 40, 2)
      ret(g, '#fff3b0', 88, 18, 4, 3)
      ret(g, '#ff3b4e', 10, 16, 3, 4)
      for (const x of [46, 55]) caixa(g, '#fff3b0', x, 1, 4, 1)
      ret(g, '#8a91b8', 22, 31, 60, 3)
      for (const x of [33, 66]) caixa(g, '#fbbf24', x, 26, 3, 7)
      roda(g, 22, 34, 13, m)
      roda(g, 80, 34, 13, m)
    }
  })
}
