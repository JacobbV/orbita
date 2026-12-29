// Clima da pista: quanto chove, quanto o asfalto segura e onde estão as poças.
// O desenho das poças e a física usam a mesma tabela: a poça que se vê é a que faz o carro boiar.

/** 0 é seco; 1, chuva fraca; 2, média; 3, muito forte. */
export type Chuva = 0 | 1 | 2 | 3

export const CLIMAS = [
  { id: 'seco', nome: 'Seco', texto: 'Noite de lua, asfalto seco e segurando bem.' },
  { id: 'fraca', nome: 'Chuva fraca', texto: 'Asfalto úmido e poucas poças. Escorrega um pouco mais.' },
  { id: 'media', nome: 'Chuva média', texto: 'Poças espalhadas. Pé fundo na curva solta a traseira.' },
  { id: 'forte', nome: 'Chuva muito forte', texto: 'Muita água e raios. Correndo, o carro boia nas poças; freando demais, a roda trava.' },
] as const

/** Aderência do asfalto em cada clima. */
export const ADERENCIA = [1.15, 1.06, 1, 0.93] as const
/** Entre que valores da mancha a poça começa e fica cheia. Seco não tem poça. */
export const BEIRA_DA_POCA = [[2, 3], [0.6, 0.74], [0.5, 0.66], [0.4, 0.57]] as const
/** Água que cobre o asfalto mesmo fora das poças. */
const LAMINA = [0, 0, 0.12, 0.32] as const

export const LADO_DA_TABELA = 64
/** Sorteio fixo que forma as manchas. */
export const TABELA = (() => {
  const t = new Uint8Array(LADO_DA_TABELA ** 2)
  let s = 20261
  for (let i = 0; i < t.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    t[i] = s >>> 24
  }
  return t
})()

function mancha(x: number, y: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [a, b] = [x - i, y - j]
  const [f, g] = [a * a * (3 - 2 * a), b * b * (3 - 2 * b)]
  const m = LADO_DA_TABELA - 1
  const v = (p: number, q: number) => TABELA[((j + q) & m) * LADO_DA_TABELA + ((i + p) & m)]! / 255
  return (v(0, 0) * (1 - f) + v(1, 0) * f) * (1 - g) + (v(0, 1) * (1 - f) + v(1, 1) * f) * g
}

/** Água embaixo do pneu naquele ponto da pista, de 0 (nada) a 1 (poça cheia). */
export function aguaEm(chuva: Chuva, x: number, z: number) {
  if (!chuva) return 0
  const [de, ate] = BEIRA_DA_POCA[chuva]
  const t = Math.min(1, Math.max(0, (mancha(x * 0.16, z * 0.16) * 0.65 + mancha(x * 0.47 + 9, z * 0.47 + 9) * 0.35 - de) / (ate - de)))
  return Math.max(LAMINA[chuva], t * t * (3 - 2 * t))
}
