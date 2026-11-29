// =============================================================================
// Paleta compartilhada da arte em pixels. Espelha styles/tokens.css e aplica
// "hue-shifting": sombras puxam para o índigo e brilhos para o amarelo quente.
// Arte original, todos os direitos reservados (veja LICENCA-ARTE.md).
// =============================================================================

export const TOKENS = {
  espaco: '#0b0e1f',
  casco: '#161b33',
  borda: '#2a3160',
  contorno: '#1b1530',
  ciano: '#22d3ee',
  cianoClaro: '#a5f3fc',
  nebulosa: '#a78bfa',
  estrela: '#fbbf24',
  brilhoQuente: '#fef08a',
  plasma: '#f472b6',
  sucesso: '#34d399',
  texto: '#e5e7f5',
  textoSuave: '#9ca3c7',
} as const

export type Rgb = readonly [number, number, number]

export function hexParaRgb(hex: string): Rgb {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

export function rgbParaHex([r, g, b]: Rgb): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

/** Mistura `a` com `b` (0 = a, 1 = b). */
export function misturar(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexParaRgb(a)
  const [br, bg, bb] = hexParaRgb(b)
  return rgbParaHex([ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t])
}

/** Sombra com mudança de matiz: nunca preto puro, sempre puxando para o índigo. */
export function sombra(cor: string, forca = 0.35): string {
  return misturar(cor, TOKENS.contorno, forca)
}

/** Luz com mudança de matiz: puxa para o amarelo quente. */
export function luz(cor: string, forca = 0.35): string {
  return misturar(cor, TOKENS.brilhoQuente, forca)
}

/** Rampa de tons do mais escuro ao mais claro (4 a 6 tons). */
export function rampa(base: string, tons = 5): string[] {
  const n = Math.max(3, Math.min(6, Math.round(tons)))
  const meio = Math.floor(n / 2)
  return Array.from({ length: n }, (_, i) => {
    if (i === meio) return base
    return i < meio ? sombra(base, 0.18 * (meio - i) + 0.1) : luz(base, 0.16 * (i - meio) + 0.04)
  })
}

/** Paleta de cada jogo, derivada da paleta do site. */
export const PALETA_DOS_JOGOS = {
  forca: { fundo: '#0b0e1f', nebulosa: '#6d4fd6', estacao: '#8a93b8', planeta: '#e0904c', oxigenio: TOKENS.ciano },
  cacaBugs: { fundo: '#10142e', pedra: '#b5603c', musgo: '#3f9a5a', tocha: '#ffb23c', nucleo: '#34d399' },
  futebol: { fundo: '#0b0e1f', grama: '#2fb860', casco: '#2a3160', sol: '#fbbf24', gelo: '#22d3ee' },
  impostor: { fundo: '#0b0e1f', piso: '#3a4166', alerta: '#ff5078', terminal: '#22d3ee' },
  escola: { fundo: '#0b0e1f', piso: '#c9cbd8', tijolo: '#b3573a', madeira: '#b7773c', luzDePorta: '#ffd479' },
} as const
