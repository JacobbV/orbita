// Kit de HUD em pixels: moldura chanfrada com rebites, corações e barras.
import { TOKENS } from './paleta'
import { ret, type Contexto } from './canvas'

/** Moldura espacial chanfrada: miolo escuro, borda índigo e rebites ciano nos cantos. */
export function moldura(ctx: Contexto, x: number, y: number, w: number, h: number, cor: { miolo?: string; borda?: string; rebite?: string } = {}) {
  const { miolo = '#0f1330', borda = TOKENS.borda, rebite = TOKENS.ciano } = cor
  ret(ctx, x + 2, y, w - 4, h, borda)
  ret(ctx, x, y + 2, w, h - 4, borda)
  ret(ctx, x + 2, y + 2, w - 4, h - 4, miolo)
  ret(ctx, x + 3, y + 3, w - 6, 1, '#1c2250')
  for (const [cx, cy] of [
    [x + 3, y + 3],
    [x + w - 4, y + 3],
    [x + 3, y + h - 4],
    [x + w - 4, y + h - 4],
  ] as const) {
    ret(ctx, cx, cy, 1, 1, rebite)
  }
}

const CORACAO = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...']

/** Coração de 7×6 pixels; `cheio` falso desenha vazio. */
export function coracao(ctx: Contexto, x: number, y: number, cheio: boolean) {
  CORACAO.forEach((linha, j) => {
    ;[...linha].forEach((c, i) => {
      if (c !== 'X') return
      const borda = j === 0 || i === 0 || j === CORACAO.length - 1
      ret(ctx, x + i, y + j, 1, 1, cheio ? (borda ? '#c2234a' : j < 2 ? '#ff8aa4' : '#ff4d6d') : '#2a2a40')
    })
  })
}

/** Barra segmentada (ex.: oxigênio): `cheios` de `total` segmentos acesos. */
export function barraSegmentada(ctx: Contexto, x: number, y: number, total: number, cheios: number, cor: string = TOKENS.ciano, largura = 10, altura = 7) {
  for (let i = 0; i < total; i++) {
    const ligado = i < cheios
    const sx = x + i * (largura + 3)
    ret(ctx, sx - 1, y - 1, largura + 2, altura + 2, '#05060f')
    ret(ctx, sx, y, largura, altura, ligado ? cor : '#161a38')
    if (ligado) ret(ctx, sx, y, largura, 2, '#d8faff')
  }
}
