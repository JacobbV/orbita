import { describe, expect, it } from 'vitest'
import { CIRCUITOS } from './circuitos'
import { ASFALTO, GRAMA, novoCarro, simular } from './fisica'
import { encostarNaMureta, LARGURA, SERRA } from './pista'

describe.each(CIRCUITOS.map((c) => [c.nome, c.pista] as const))('volta completa: %s', (_, pista) => {
  it('dá para fazer a volta inteira sem sair do asfalto, freando antes das curvas', () => {
    const { x, z, direcao } = pista.ponto(5)
    const c = novoCarro(x, z, direcao)
    let andou = 0
    let maior = 0
    let pico = 0
    let tempo = 0
    let s = pista.localizar(c).s
    while (andou < pista.volta && tempo < 200) {
      const alvo = pista.ponto(s + 8 + Math.abs(c.u) * 0.4)
      const erro = Math.atan2(alvo.x - c.x, alvo.z - c.z) - c.direcao
      const volante = -Math.atan2(Math.sin(erro), Math.cos(erro)) * 5
      // Velocidade que permite chegar a cada curva à frente já devagar o bastante
      let limite = 60
      for (let d = 0; d < 160; d += 8) {
        const naCurva = Math.sqrt(11 / Math.max(Math.abs(pista.curvatura(s + d)), 0.0005))
        limite = Math.min(limite, Math.sqrt(naCurva ** 2 + 2 * 7 * d))
      }
      simular(c, { volante, acelerador: c.u < limite ? 1 : 0, freio: c.u > limite + 1 ? 1 : 0, freioDeMao: false }, ASFALTO, 1 / 60)
      tempo += 1 / 60
      const onde = pista.localizar(c)
      andou += ((onde.s - s + pista.volta * 1.5) % pista.volta) - pista.volta / 2
      s = onde.s
      maior = Math.max(maior, Math.abs(onde.lado))
      pico = Math.max(pico, c.u * 3.6)
    }
    expect(andou).toBeGreaterThanOrEqual(pista.volta)
    expect(maior).toBeLessThan(LARGURA / 2)
    expect(pico).toBeGreaterThan(130)
    expect(tempo).toBeLessThan(120)
  })
})

describe('mureta', () => {
  it.each([0.3, 0.8, 1.5, 2.6])('batendo com ângulo %s e acelerando, o carro segue andando', (angulo) => {
    const c = novoCarro(0, 60, angulo)
    c.u = 60 / 3.6
    c.marcha = 2
    for (let i = 0; i < 60 * 5; i++) {
      const naGrama = Math.abs(SERRA.localizar(c).lado) > LARGURA / 2 + 0.9
      simular(c, { volante: 0, acelerador: 1, freio: 0, freioDeMao: false }, naGrama ? GRAMA : ASFALTO, 1 / 60)
      encostarNaMureta(SERRA, c, 1 / 60)
    }
    expect(c.u * 3.6).toBeGreaterThan(40)
  })
})
