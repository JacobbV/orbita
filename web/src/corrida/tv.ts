// Câmeras de televisão na beira da pista: ficam paradas, giram para acompanhar o carro e dão zoom.
import { beiraDosBoxes } from './boxes'
import { comecosDeCurva } from './curvas'
import { LARGURA, MURETA, type Pista } from './pista'

export interface Posto {
  s: number
  lado: number
  alto: number
}

/** Espaço entre a zebra e a mureta, onde nada tampa a vista. */
const BEIRA = (LARGURA / 2 + MURETA) / 2 + 2.5
const ALTURAS = [1.3, 4.2, 0.8, 7.5, 2.2]
const ENTRE = 135

/** Um posto por curva, por fora dela, e outros para cobrir as retas. */
export function criarPostos(pista: Pista): Posto[] {
  const curvas = comecosDeCurva(pista).map((c) => ({ s: (c.s + 25) % pista.volta, lado: c.sentido > 0 ? BEIRA : -BEIRA }))
  if (!curvas.length) curvas.push({ s: 0, lado: BEIRA })
  const todos: Omit<Posto, 'alto'>[] = []
  curvas.forEach((c, i) => {
    todos.push(c)
    const proxima = curvas[(i + 1) % curvas.length]!
    const vao = (proxima.s - c.s + pista.volta - 0.001) % pista.volta
    const partes = Math.max(1, Math.round(vao / ENTRE))
    for (let k = 1; k < partes; k++) {
      const s = (c.s + (vao * k) / partes) % pista.volta
      const dobra = pista.curvatura(s)
      todos.push({ s, lado: Math.abs(dobra) > 0.002 ? Math.sign(dobra) * BEIRA : k % 2 ? -BEIRA : BEIRA })
    }
  })
  return todos.sort((a, b) => a.s - b.s).map((p, i) => ({ ...p, lado: p.lado > 0 && beiraDosBoxes(pista, p.s) > LARGURA / 2 + 1 ? -p.lado : p.lado, alto: ALTURAS[i % ALTURAS.length]! }))
}

/** O posto que mostra quem está em `s`: o mais perto pela pista, preferindo o que ainda está à frente. */
export function postoDe(postos: readonly Posto[], s: number, volta: number) {
  let melhor = 0
  let menor = Infinity
  postos.forEach((p, i) => {
    const falta = ((p.s - s + volta * 1.5) % volta) - volta / 2
    const custo = falta >= 0 ? falta : -falta * 2.2
    if (custo < menor) {
      menor = custo
      melhor = i
    }
  })
  return melhor
}
