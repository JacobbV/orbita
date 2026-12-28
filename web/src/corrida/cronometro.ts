// Conta as voltas: o tempo começa quando o carro anda e a volta só vale
// se ele passar pela metade da pista antes de cruzar a largada.
export function criarCronometro(comprimento: number, largada: number) {
  let antes = 0
  let passouDaMetade = false
  const c = { volta: 1, tempo: 0, ultima: null as number | null, melhor: null as number | null, correndo: false }
  return {
    estado: c,
    avancar(posicao: number, andando: boolean, dt: number) {
      if (andando) c.correndo = true
      if (c.correndo) c.tempo += dt
      const s = (posicao - largada + comprimento) % comprimento
      if (s > comprimento * 0.4 && s < comprimento * 0.6) passouDaMetade = true
      if (passouDaMetade && antes > comprimento * 0.9 && s < comprimento * 0.1) {
        c.ultima = c.tempo
        c.melhor = c.melhor === null ? c.tempo : Math.min(c.melhor, c.tempo)
        c.tempo = 0
        c.volta++
        passouDaMetade = false
      }
      antes = s
    },
    /** Volta para a largada, guardando a melhor volta. */
    recomecar() {
      antes = 0
      passouDaMetade = false
      Object.assign(c, { volta: 1, tempo: 0, correndo: false })
    },
  }
}
