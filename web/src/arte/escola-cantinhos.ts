// Cantinhos de jogos do pátio da escola virtual (térreo). Arte original, desenhada em
// pixels pelo código, todos os direitos reservados (veja LICENCA-ARTE.md).
// Fica fora de escola.ts para o desenho e a lista não incharem o arquivo do mapa.

import type { Pinta } from './escola'

const T = 16 // mesmo TILE do mapa

export type JogoDoCantinho = 'xadrez' | 'passatempos' | 'futebol' | 'caca-bugs' | 'castelo' | 'impostor'

export interface Cantinho {
  id: JogoDoCantinho
  nome: string
  /** O que abre: o id do jogo em /jogos?jogo=…; "passatempos" mostra memória, forca e caça-palavras. */
  rota: string
  /** Retângulo que barra o boneco, em pixels. */
  rect: readonly [number, number, number, number]
  /** Onde o boneco fica para jogar (tile). */
  acesso: readonly [number, number]
  /** Onde flutua o nome (pixels). */
  placa: readonly [number, number]
}

export const CANTINHOS: readonly Cantinho[] = [
  { id: 'xadrez', nome: 'Xadrez espacial', rota: 'xadrez', rect: [10 * T, 22 * T, 56, 44], acesso: [11, 25], placa: [10 * T + 28, 22 * T - 6] },
  { id: 'passatempos', nome: 'Passatempos', rota: 'passatempos', rect: [16 * T, 20 * T + 6, 100, 56], acesso: [19, 24], placa: [16 * T + 50, 20 * T] },
  { id: 'futebol', nome: 'Futebol espacial', rota: 'futebol', rect: [37 * T - 2, 20 * T - 2, 164, 84], acesso: [36, 22], placa: [37 * T + 80, 20 * T - 6] },
  { id: 'caca-bugs', nome: 'Caça-bugs', rota: 'caca-bugs', rect: [38 * T, 26 * T, 28, 46], acesso: [37, 27], placa: [38 * T + 14, 26 * T - 7] },
  { id: 'castelo', nome: 'Castelo do Código', rota: 'castelo', rect: [41 * T, 26 * T, 28, 46], acesso: [43, 27], placa: [41 * T + 14, 26 * T - 7] },
  { id: 'impostor', nome: 'Nave: Impostor', rota: 'impostor', rect: [48 * T + 8 - 22, 27 * T + 8 - 22, 44, 44], acesso: [46, 27], placa: [48 * T + 8, 27 * T + 8 - 28] },
]

/** O cantinho mais perto do ponto (pés do boneco), até `alcance` pixels da borda dele. */
export function cantinhoPerto(x: number, y: number, alcance = 14): Cantinho | undefined {
  let melhor: Cantinho | undefined
  let dist = alcance
  for (const c of CANTINHOS) {
    const [rx, ry, rw, rh] = c.rect
    const d = Math.hypot(Math.max(rx - x, 0, x - (rx + rw)), Math.max(ry - y, 0, y - (ry + rh)))
    if (d <= dist) {
      melhor = c
      dist = d
    }
  }
  return melhor
}

export function cantinhoNoPonto(x: number, y: number): Cantinho | undefined {
  return CANTINHOS.find(({ rect: [rx, ry, rw, rh] }) => x >= rx - 4 && x <= rx + rw + 4 && y >= ry - 4 && y <= ry + rh + 4)
}

function disco(pinta: Pinta, cx: number, cy: number, r: number, cor: string) {
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y))
    pinta(cx - w, cy + y, 2 * w + 1, 1, cor)
  }
}

function anel(pinta: Pinta, cx: number, cy: number, r: number, cor: string) {
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y))
    const w2 = Math.floor(Math.sqrt(Math.max(0, (r - 1) * (r - 1) - y * y)))
    pinta(cx - w, cy + y, w - w2 + 1, 1, cor)
    pinta(cx + w2, cy + y, w - w2 + 1, 1, cor)
  }
}

const sombra = (pinta: Pinta, x: number, y: number, w: number, h: number) => pinta(x, y, w, h, 'rgba(0,0,0,0.28)')

function xadrez(pinta: Pinta) {
  const x = 10 * T
  const y = 22 * T
  sombra(pinta, x + 2, y + 40, 52, 8)
  pinta(x + 4, y + 20, 8, 22, '#241d52')
  pinta(x + 44, y + 20, 8, 22, '#241d52')
  pinta(x, y, 56, 24, '#14122a')
  pinta(x + 2, y + 2, 52, 20, '#2b2260')
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) pinta(x + 8 + i * 6, y + 4 + j * 4, 6, 4, (i + j) % 2 ? '#a78bfa' : '#1a1440')
  pinta(x + 17, y + 7, 2, 3, '#22d3ee')
  pinta(x + 29, y + 11, 2, 3, '#f472b6')
  pinta(x + 23, y + 5, 2, 3, '#22d3ee')
  pinta(x + 35, y + 9, 2, 3, '#f472b6')
  for (const bx of [x + 8, x + 40]) {
    disco(pinta, bx + 3, y + 33, 4, '#14122a')
    disco(pinta, bx + 3, y + 32, 4, '#4a3f8f')
  }
}

function passatempos(pinta: Pinta) {
  const base = 16 * T
  const quadros: [string, string][] = [['memoria', '#3e7bf0'], ['forca', '#e05252'], ['palavras', '#22a06b']]
  quadros.forEach(([k, c], n) => {
    const x = base + n * 34
    const y = 20 * T + 6
    sombra(pinta, x + 2, y + 54, 30, 6)
    pinta(x + 14, y + 36, 4, 20, '#241d52')
    pinta(x, y, 32, 38, '#14122a')
    pinta(x + 2, y + 2, 28, 34, c)
    pinta(x + 3, y + 3, 26, 32, '#0d0b22')
    pinta(x + 3, y + 3, 26, 4, c)
    if (k === 'memoria') for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) pinta(x + 5 + i * 8, y + 10 + j * 8, 6, 6, (i + j) % 2 ? '#fbbf24' : '#a78bfa')
    if (k === 'forca') {
      pinta(x + 8, y + 10, 2, 22, '#e5e7f5')
      pinta(x + 8, y + 10, 12, 2, '#e5e7f5')
      pinta(x + 18, y + 10, 2, 5, '#e5e7f5')
      disco(pinta, x + 19, y + 18, 3, '#fbbf24')
      pinta(x + 18, y + 21, 2, 6, '#fbbf24')
      for (let i = 0; i < 4; i++) pinta(x + 6 + i * 6, y + 31, 4, 2, '#9ca3c7')
    }
    if (k === 'palavras') for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) pinta(x + 6 + i * 5, y + 10 + j * 6, 3, 3, i === j ? '#fbbf24' : '#4b6b5a')
  })
}

function futebol(pinta: Pinta) {
  const x = 37 * T
  const y = 20 * T
  const w = 10 * T
  const h = 5 * T
  sombra(pinta, x + 4, y + h + 2, w, 10)
  pinta(x - 2, y - 2, w + 4, h + 4, '#0d0b22')
  pinta(x, y, w, h, '#1e6b4a')
  for (let i = 0; i < 10; i++) pinta(x + i * T, y, T, h, i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)')
  const L = '#e5e7f5'
  pinta(x + 3, y + 3, w - 6, 1, L)
  pinta(x + 3, y + h - 4, w - 6, 1, L)
  pinta(x + 3, y + 3, 1, h - 6, L)
  pinta(x + w - 4, y + 3, 1, h - 6, L)
  pinta(x + w / 2, y + 3, 1, h - 6, L)
  anel(pinta, x + w / 2, y + h / 2, 11, L)
  for (const gx of [x - 2, x + w - 4]) {
    pinta(gx, y + 28, 6, 26, '#0d0b22')
    pinta(gx + 1, y + 29, 4, 24, '#9ca3c7')
  }
  disco(pinta, x + w / 2, y + h / 2, 3, '#ffffff')
  disco(pinta, x + w / 2, y + h / 2 + 1, 1, '#9ca3c7')
  pinta(x - 2, y + h + 2, w + 4, 3, '#22d3ee')
}

function fliperama(pinta: Pinta, x: number, cor: string) {
  const y = 26 * T
  sombra(pinta, x + 2, y + 44, 30, 6)
  pinta(x, y, 28, 46, '#1c1a3a')
  pinta(x + 3, y + 4, 22, 16, '#0a0a1c')
  pinta(x + 4, y + 5, 20, 14, cor)
  pinta(x + 7, y + 8, 3, 3, '#fff')
  pinta(x + 16, y + 12, 3, 3, '#ffd25a')
  pinta(x + 3, y + 24, 22, 6, '#2e2a5e')
  pinta(x + 6, y + 25, 4, 4, '#fbbf24')
  pinta(x + 15, y + 25, 4, 4, '#f472b6')
  pinta(x + 20, y + 25, 3, 3, '#22d3ee')
  pinta(x + 3, y + 34, 22, 10, '#14122a')
}

function nave(pinta: Pinta) {
  const cx = 48 * T + 8
  const cy = 27 * T + 8
  sombra(pinta, cx - 22, cy + 16, 44, 8)
  disco(pinta, cx, cy, 22, '#14122a')
  disco(pinta, cx, cy, 20, '#6b7280')
  disco(pinta, cx, cy, 16, '#374151')
  anel(pinta, cx, cy, 16, '#9ca3c7')
  disco(pinta, cx, cy, 12, '#0b0e1f')
  for (let a = 0; a < 8; a++) pinta(Math.round(cx + Math.cos((a * Math.PI) / 4) * 18) - 1, Math.round(cy + Math.sin((a * Math.PI) / 4) * 18) - 1, 3, 3, '#fbbf24')
  pinta(cx - 5, cy - 6, 10, 12, '#e05252')
  pinta(cx - 3, cy - 4, 6, 4, '#a5f3fc')
  pinta(cx - 7, cy - 2, 2, 8, '#b91c1c')
  pinta(cx - 5, cy + 5, 4, 3, '#b91c1c')
  pinta(cx + 1, cy + 5, 4, 3, '#b91c1c')
  pinta(cx - 2, cy - 22, 4, 3, '#ef4444')
}

/** Desenha os cantinhos por cima do pátio (depois das árvores e dos bancos). */
export function desenharCantinhos(pinta: Pinta): void {
  xadrez(pinta)
  passatempos(pinta)
  futebol(pinta)
  fliperama(pinta, 38 * T, '#e05252')
  fliperama(pinta, 41 * T, '#3e7bf0')
  nave(pinta)
}
