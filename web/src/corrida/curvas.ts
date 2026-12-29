// Onde ficam as curvas de cada pista.
import { LARGURA, type Pista } from './pista'

export const MEIA = LARGURA / 2

export interface Trecho {
  de: number
  ate: number
  /** 1 para a esquerda, -1 para a direita. O lado de fora da curva é `sentido` vezes o afastamento. */
  sentido: number
  /** Quanto a curva vira, em radianos. */
  giro: number
  /** Curvatura no ponto mais fechado. */
  pico: number
}

/** Começo de cada curva de verdade (raio menor que 200 m depois de um trecho mais aberto). */
export function comecosDeCurva(pista: Pista) {
  const curvas: { s: number; sentido: number }[] = []
  let livre = 0
  for (let s = 0; s < pista.volta; s += 4) {
    const c = pista.curvatura(s)
    if (Math.abs(c) < 1 / 260) livre += 4
    else if (Math.abs(c) > 1 / 200) {
      if (livre >= 60) curvas.push({ s, sentido: Math.sign(c) })
      livre = 0
    }
  }
  return curvas
}

/** As mesmas curvas, com o fim, o quanto viram e o ponto mais fechado. */
export function trechosDeCurva(pista: Pista): Trecho[] {
  return comecosDeCurva(pista).map(({ s, sentido }) => {
    let [ate, giro, pico] = [s, 0, 0]
    while (pista.curvatura(ate) * sentido > 1 / 250 && ate < s + 700) {
      giro += pista.curvatura(ate) * 2
      pico = Math.max(pico, Math.abs(pista.curvatura(ate)))
      ate += 2
    }
    return { de: s, ate, sentido, giro, pico }
  })
}
