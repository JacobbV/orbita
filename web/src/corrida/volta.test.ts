import { describe, expect, it } from 'vitest'
import { novoCarro, simular } from './fisica'
import { LARGURA, localizar, pontoNaPista, VOLTA } from './pista'

describe('volta completa', () => {
  it('dá para fazer a volta inteira sem sair do asfalto, freando antes das curvas', () => {
    const c = novoCarro(0, 5)
    let andou = 0
    let maior = 0
    let pico = 0
    let s = 5
    for (let i = 0; i < 60 * 90 && andou < VOLTA; i++) {
      const alvo = pontoNaPista(s + 8 + Math.abs(c.u) * 0.45)
      const erro = Math.atan2(alvo.x - c.x, alvo.z - c.z) - c.direcao
      const volante = -Math.atan2(Math.sin(erro), Math.cos(erro)) * 4
      // Reta até 160 km/h; perto e dentro das curvas, 72 km/h
      const curvaPerto = [0, 30, 60, 90].some((d) => Math.abs(pontoNaPista(s + d).direcao % Math.PI) > 0.001)
      const limite = (curvaPerto ? 72 : 160) / 3.6
      simular(c, { volante, acelerador: c.u < limite ? 1 : 0, freio: c.u > limite + 1 ? 1 : 0, freioDeMao: false }, 1.15, 1 / 60)
      const onde = localizar(c)
      andou += ((onde.s - s + VOLTA * 1.5) % VOLTA) - VOLTA / 2
      s = onde.s
      maior = Math.max(maior, Math.abs(onde.lado))
      pico = Math.max(pico, c.u * 3.6)
    }
    expect(andou).toBeGreaterThanOrEqual(VOLTA)
    expect(maior).toBeLessThan(LARGURA / 2)
    expect(pico).toBeGreaterThan(130)
  })
})
