import { describe, expect, it } from 'vitest'
import { anguloMaximo, ASFALTO, GRAMA, novoCarro, simular, trocarMarcha, zonaDaTroca, type Carro, type Comandos } from './fisica'

const SOLTO: Comandos = { volante: 0, acelerador: 0, freio: 0, freioDeMao: false }

function rodar(c: Carro, k: Partial<Comandos>, segundos: number, aderencia = ASFALTO) {
  for (let t = 0; t < segundos; t += 1 / 60) simular(c, { ...SOLTO, ...k }, aderencia, 1 / 60)
  return c
}

describe('física do carro', () => {
  it('fica parado sem comandos', () => {
    const c = rodar(novoCarro(), {}, 3)
    expect(c.u).toBe(0)
    expect(c.z).toBeCloseTo(0, 3)
  })

  it('acelera de 0 a 100 km/h entre 3,5 e 7 segundos, trocando de marcha', () => {
    const c = novoCarro()
    let t = 0
    while (c.u < 100 / 3.6 && t < 20) {
      rodar(c, { acelerador: 1 }, 0.1)
      t += 0.1
    }
    expect(t).toBeGreaterThan(3.5)
    expect(t).toBeLessThan(7)
    expect(c.marcha).toBeGreaterThan(1)
    expect(Math.abs(c.x)).toBeLessThan(0.01)
  })

  it('tem velocidade máxima', () => {
    const c = rodar(novoCarro(), { acelerador: 1 }, 60)
    expect(c.u * 3.6).toBeGreaterThan(200)
    expect(c.u * 3.6).toBeLessThan(270)
  })

  it('freia de 150 km/h até parar em menos de 120 metros, sem andar para trás', () => {
    const c = novoCarro()
    c.u = 150 / 3.6
    c.marcha = 4
    while (c.u > 0.5) simular(c, { ...SOLTO, freio: 1 }, ASFALTO, 1 / 60)
    expect(c.z).toBeGreaterThan(60)
    expect(c.z).toBeLessThan(120)
  })

  it('volante para a direita leva o carro para a direita (x negativo)', () => {
    const c = novoCarro()
    c.u = 15
    c.marcha = 2
    rodar(c, { volante: 1, acelerador: 0.3 }, 1)
    expect(c.direcao).toBeLessThan(0)
    expect(c.x).toBeLessThan(-1)
  })

  it('em alta velocidade o carro não faz a curva fechada', () => {
    const giroAte = (velocidade: number) => {
      const c = novoCarro()
      c.u = velocidade
      c.marcha = 4
      rodar(c, { volante: 1 }, 1)
      return Math.abs(c.u / c.giro) // raio da curva
    }
    expect(giroAte(45)).toBeGreaterThan(giroAte(15) * 2)
    expect(anguloMaximo(60)).toBeLessThan(anguloMaximo(5))
  })

  it('na grama vira menos e perde velocidade', () => {
    const curva = (aderencia: number) => {
      const c = novoCarro()
      c.u = 30
      c.marcha = 3
      return rodar(c, { volante: 1 }, 1, aderencia)
    }
    expect(Math.abs(curva(GRAMA).direcao)).toBeLessThan(Math.abs(curva(ASFALTO).direcao))
    const solto = (aderencia: number) => {
      const c = novoCarro()
      c.u = 30
      c.marcha = 3
      return rodar(c, {}, 2, aderencia).u
    }
    expect(solto(GRAMA)).toBeLessThan(solto(ASFALTO))
  })

  it('o freio de mão faz a traseira derrapar', () => {
    const c = novoCarro()
    c.u = 25
    c.marcha = 3
    let derrapou = false
    for (let i = 0; i < 60; i++) {
      simular(c, { ...SOLTO, volante: 1, freioDeMao: true }, ASFALTO, 1 / 60)
      derrapou ||= c.derrapando
    }
    expect(derrapou).toBe(true)
  })

  it('segurando o freio parado, engata a ré; o acelerador volta para a frente', () => {
    const c = rodar(novoCarro(), { freio: 1 }, 2)
    expect(c.marcha).toBe(-1)
    expect(c.z).toBeLessThan(-1)
    rodar(c, { acelerador: 1 }, 3)
    expect(c.marcha).toBeGreaterThan(0)
    expect(c.u).toBeGreaterThan(0)
  })

  it('segurando o volante em velocidade, faz a curva sem derrapar nem rodar', () => {
    for (const kmh of [60, 120, 200]) {
      const c = novoCarro()
      c.u = kmh / 3.6
      c.marcha = kmh > 150 ? 5 : 3
      let derrapou = false
      for (let i = 0; i < 180; i++) {
        simular(c, { ...SOLTO, volante: 1, acelerador: 1 }, ASFALTO, 1 / 60)
        derrapou ||= c.derrapando
      }
      expect(derrapou).toBe(false)
      expect(Math.abs(c.v)).toBeLessThan(2)
    }
  })

  it('entra a 105 km/h na curva da pista (raio de 55 m), mesmo acelerando', () => {
    for (const acelerador of [0, 1]) {
      const c = novoCarro()
      c.u = 105 / 3.6
      c.marcha = 4
      for (let i = 0; i < 60; i++) simular(c, { ...SOLTO, volante: 1, acelerador }, ASFALTO, 1 / 60)
      expect(Math.abs(c.u / c.giro)).toBeLessThan(55)
    }
  })

  it('arranca rápido no asfalto e sai da grama sem ficar preso', () => {
    expect(rodar(novoCarro(), { acelerador: 1 }, 1).u * 3.6).toBeGreaterThan(22)
    expect(rodar(novoCarro(), { acelerador: 1 }, 3, GRAMA).u * 3.6).toBeGreaterThan(45)
  })

  it('a ré passa de 40 km/h', () => {
    expect(rodar(novoCarro(), { freio: 1 }, 4).u * 3.6).toBeLessThan(-40)
  })

  it('parado, virar o volante não tira o carro do lugar', () => {
    for (const marcha of [1, -1]) {
      const c = novoCarro()
      c.marcha = marcha
      for (let i = 0; i < 180; i++) simular(c, { ...SOLTO, volante: i < 90 ? 1 : -1 }, ASFALTO, 1 / 60)
      expect(Math.hypot(c.x, c.z)).toBeLessThan(0.001)
    }
  })

  it('não estoura os números com comandos extremos', () => {
    const c = novoCarro()
    for (let i = 0; i < 1800; i++) {
      const lado = Math.floor(i / 40) % 2 ? 1 : -1
      simular(c, { volante: lado, acelerador: 1, freio: i % 300 < 60 ? 1 : 0, freioDeMao: i % 500 < 40 }, ASFALTO, 1 / 30)
    }
    expect(Number.isFinite(c.x + c.z + c.u + c.v + c.giro)).toBe(true)
    expect(Math.abs(c.giro)).toBeLessThan(8)
  })

  it('o cavalo de pau continua depois de soltar o freio de mão, se houver velocidade', () => {
    const c = novoCarro()
    c.u = 100 / 3.6
    c.marcha = 4
    for (let i = 0; i < 60; i++) simular(c, { ...SOLTO, volante: 1, freioDeMao: i < 36 }, ASFALTO, 1 / 60)
    const aoSoltar = Math.abs(c.direcao)
    for (let i = 0; i < 60; i++) simular(c, { ...SOLTO, volante: 1 }, ASFALTO, 1 / 60)
    expect(Math.abs(c.direcao) - aoSoltar).toBeGreaterThan(0.5)
    // Um puxão curto se corrige virando para o outro lado
    const d = novoCarro()
    d.u = 120 / 3.6
    d.marcha = 4
    for (let i = 0; i < 90; i++) simular(d, { ...SOLTO, volante: i < 18 ? 1 : i < 60 ? -1 : 0, freioDeMao: i < 18 }, ASFALTO, 1 / 60)
    expect(d.u * 3.6).toBeGreaterThan(90)
    // Devagar, não há o que escorregar
    const e = novoCarro()
    e.u = 4
    for (let i = 0; i < 30; i++) simular(e, { ...SOLTO, volante: 1, freioDeMao: true }, ASFALTO, 1 / 60)
    expect(e.solto).toBe(0)
  })
})

describe('marcha na mão', () => {
  /** Acelera do zero trocando em um ponto da faixa de giro; devolve metros andados e trocas perfeitas. */
  function arrancar(segundos: number, ponto: ((c: Carro) => number) | null) {
    const c = novoCarro()
    c.manual = ponto !== null
    let perfeitas = 0
    for (let t = 0; t < segundos; t += 1 / 60) {
      simular(c, { ...SOLTO, acelerador: 1 }, ASFALTO, 1 / 60)
      if (ponto && c.u / c.jeito.marchas[c.marcha - 1]! >= ponto(c) && trocarMarcha(c, 1) === 'perfeita') perfeitas++
    }
    return { z: c.z, perfeitas, marcha: c.marcha, u: c.u }
  }

  it('só troca quando mandam', () => {
    const c = novoCarro()
    c.manual = true
    rodar(c, { acelerador: 1 }, 8)
    expect(c.marcha).toBe(1)
    expect(c.u).toBeLessThan(c.jeito.marchas[0]! + 0.5)
  })

  it('a hora certa ganha do automático, por pouco, e a errada perde', () => {
    const certa = arrancar(15, (c) => zonaDaTroca(c)[0] + 0.03)
    const automatica = arrancar(15, null)
    const cedo = arrancar(15, () => 0.5)
    expect(certa.perfeitas).toBeGreaterThanOrEqual(4)
    expect(certa.z).toBeGreaterThan(automatica.z)
    expect(certa.z).toBeLessThan(automatica.z * 1.04)
    expect(cedo.z).toBeLessThan(automatica.z * 0.99)
  })

  it('não deixa reduzir com o carro rápido demais e volta para a primeira ao parar', () => {
    const c = novoCarro()
    Object.assign(c, { manual: true, marcha: 4, u: 40 })
    expect(trocarMarcha(c, -1)).toBe('giro alto')
    expect(c.marcha).toBe(4)
    c.u = 30
    expect(trocarMarcha(c, -1)).toBe('desceu')
    while (c.u > 1) simular(c, { ...SOLTO, freio: 1 }, ASFALTO, 1 / 60)
    rodar(c, { acelerador: 1 }, 0.1)
    expect(c.marcha).toBe(1)
  })

  it('no automático os botões não fazem nada', () => {
    expect(trocarMarcha(novoCarro(), 1)).toBeNull()
  })
})
