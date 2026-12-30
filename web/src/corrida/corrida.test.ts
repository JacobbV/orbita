import { describe, expect, it } from 'vitest'
import { BOXES, foraDoAsfalto, LIMITE_DOS_BOXES, naFaixa, perto, vagaDe } from './boxes'
import { bater, CASTIGO, criarCorrida, NIVEIS, VOLTAS, type Nivel } from './corrida'
import { CIRCUITOS } from './circuitos'
import { ADERENCIA, type Chuva } from './clima'
import { ASFALTO, JEITOS, novoCarro, simular, type Comandos } from './fisica'
import { LARGURA, SERRA } from './pista'
import { sorteio } from './relevo'

const PARADO: Comandos = { volante: 0, acelerador: 0, freio: 0, freioDeMao: false }

describe('corrida', () => {
  it('ninguém anda na contagem e o jogador larga em último', () => {
    const c = criarCorrida(SERRA)
    for (let i = 0; i < 60; i++) c.avancar({ ...PARADO, acelerador: 1 }, 1 / 60)
    expect(c.participantes.every((p) => p.carro.u === 0)).toBe(true)
    expect(c.classificacao().at(-1)).toBe(c.jogador)
    // Na grade, nenhum carro encosta no outro
    for (const a of c.participantes)
      for (const b of c.participantes) if (a !== b) expect(bater(a.carro, b.carro)).toBe(-1)
  })

  // O jogador fica parado na grade: aqui só os adversários disputam
  it.each(
    CIRCUITOS.flatMap((c) => (Object.keys(NIVEIS) as Nivel[]).map((n) => [c.id, n, c.pista] as const)),
  )('em %s, no nível %s, os cinco disputam e terminam sem loucura', (id, nivel, pista) => {
    const c = criarCorrida(pista, nivel, sorteio(7))
    const pilotos = c.participantes.filter((p) => p.piloto)
    let fora = 0
    let quadros = 0
    let trocas = 0
    let ordem = ''
    while (pilotos.some((p) => p.chegada === null) && c.estado.tempo < 420) {
      c.avancar(PARADO, 1 / 60)
      for (const p of pilotos) {
        quadros++
        if (Math.abs(p.lado) > LARGURA / 2 + 1) fora++
      }
      const nova = c.classificacao().map((p) => p.nome).join()
      if (nova !== ordem) trocas++
      ordem = nova
    }
    const tempos = pilotos.map((p) => p.chegada! / VOLTAS)
    for (const t of tempos) {
      expect(t).toBeGreaterThan(55)
      expect(t).toBeLessThan(120)
    }
    expect(fora / quadros).toBeLessThan(0.05)
    // Nas pistas novas há menos pontos de ultrapassagem que na Serra
    expect(trocas).toBeGreaterThan(id === 'serra' ? 3 : 1)
  }, 60_000)

  it('uma fechada do jogador tira o adversário da linha dele', () => {
    const c = criarCorrida(SERRA, 'medio', sorteio(7))
    c.estado.contagem = 0
    const rival = c.participantes[0]!
    const por = (p: typeof rival, s: number, lado: number, desvio: number) => {
      const q = SERRA.ponto(s, lado)
      p.carro = novoCarro(q.x, q.z, q.direcao + desvio)
      p.carro.u = 40
      p.s = s
      p.lado = lado
    }
    por(rival, 150, 3, 0)
    por(c.jogador, 150, 0.6, -0.12)
    let longe = 0
    for (let i = 0; i < 90; i++) {
      c.avancar({ ...PARADO, volante: i < 30 ? 0.3 : 0, acelerador: 1 }, 1 / 60)
      longe = Math.max(longe, rival.lado)
    }
    expect(longe).toBeGreaterThan(5)
  })
})

describe('vácuo, pneu e classificação', () => {
  /** Velocidade do jogador depois de seis segundos de reta, com ou sem um rival na frente. */
  function embalar(comRival: boolean) {
    const c = criarCorrida(SERRA, 'medio', sorteio(7))
    c.estado.contagem = 0
    c.participantes.forEach((p, i) => {
      const s = p === c.jogador ? 30 : comRival && i === 0 ? 48 : 1400 + i * 20
      const q = SERRA.ponto(s)
      p.carro = { ...novoCarro(q.x, q.z, q.direcao), u: 45, marcha: 5 }
      p.s = s
      p.lado = p.largou = 0
    })
    let maior = 0
    for (let i = 0; i < 90; i++) {
      c.avancar({ ...PARADO, acelerador: 1 }, 1 / 60)
      maior = Math.max(maior, c.jogador.carro.vacuo)
    }
    return { u: c.jogador.carro.u, vacuo: maior }
  }
  it('atrás de um rival rápido o carro embala mais', () => {
    const [com, sem] = [embalar(true), embalar(false)]
    expect(sem.vacuo).toBe(0)
    expect(com.vacuo).toBeGreaterThan(0.4)
    expect(com.u).toBeGreaterThan(sem.u + 0.3)
  })

  it('o freio de mão gasta muito mais pneu que andar limpo', () => {
    const gastar = (freioDeMao: boolean) => {
      const c = { ...novoCarro(), u: 40, marcha: 5 }
      for (let i = 0; i < 120; i++) simular(c, { ...PARADO, acelerador: 0.6, freioDeMao }, 1.15, 1 / 60)
      return c.desgaste
    }
    expect(gastar(true)).toBeGreaterThan(gastar(false) * 10)
  })

  it('na classificação cada um corre sozinho, e a ordem dos tempos vira a grade', () => {
    const q = criarCorrida(SERRA, 'medio', sorteio(7), { classificando: true })
    q.jogador.chegada = 70
    q.terminar()
    const ordem = q.classificacao()
    expect(ordem.every((p) => p.chegada! > 60 && p.chegada! < 90)).toBe(true)
    const grade = ordem.map((p) => p.nome)
    expect(grade[0]).toBe('Você')
    const c = criarCorrida(SERRA, 'medio', sorteio(7), { grade })
    expect(c.classificacao().map((p) => p.nome)).toEqual(grade)
    expect(c.participantes.at(-1)).toBe(c.jogador)
  })
})

describe('batida', () => {
  it('por trás, empurra o da frente e segura o de trás', () => {
    const a = novoCarro(0, 0)
    const b = novoCarro(0.3, 4)
    a.u = 30
    b.u = 20
    expect(bater(a, b)).toBeCloseTo(10, 0)
    expect(a.u).toBeLessThan(30)
    expect(b.u).toBeGreaterThan(20)
    expect(b.z - a.z).toBeGreaterThan(4)
    expect(bater(novoCarro(0, 0), novoCarro(3, 0))).toBe(-1)
  })

  /** Dois carros a 140 km/h: `a` encosta de lado em `b`, `atras` metros atrás do meio dele. */
  function encostar(atras: number, lateral: number) {
    const a = novoCarro(1.95, -atras)
    const b = novoCarro(0, 0)
    a.u = b.u = 39
    a.marcha = b.marcha = 4
    a.v = -lateral
    bater(a, b)
    for (let i = 0; i < 240; i++) simular(b, { ...PARADO, acelerador: 0.6 }, 1.15, 1 / 120)
    return Math.abs(b.direcao)
  }
  it('um toque na lateral traseira faz o outro perder a traseira', () => {
    expect(encostar(1.3, 2)).toBeGreaterThan(0.5)
  })
  it('um raspão de leve ou no meio do carro não faz ninguém rodar', () => {
    expect(encostar(1.3, 0.4)).toBeLessThan(0.2)
    expect(encostar(0, 2)).toBeLessThan(0.1)
  })
})

describe('cada carro com seu jeito', () => {
  const SOBE: Comandos = { ...PARADO, acelerador: 1 }
  /** Melhor volta de classificação do piloto Lira com o mesmo carro para todos. */
  const volta = (qual: keyof typeof JEITOS, pista = SERRA) => {
    const c = criarCorrida(pista, 'dificil', sorteio(5), { classificando: true, jeitos: Array.from({ length: 6 }, () => JEITOS[qual]) })
    const lira = c.participantes[0]!
    while (lira.chegada === null && c.estado.tempo < 260) c.avancar(PARADO, 1 / 60)
    return lira.chegada!
  }

  it('nenhum carro é imbatível: a volta fica a menos de 4% da do Perseu', () => {
    for (const { pista } of CIRCUITOS) {
      const base = volta('esportivo', pista)
      const outros = (['gt', 'hatch', 'suv', 'seda'] as const).map((qual) => volta(qual, pista) / base)
      for (const o of outros) expect(Math.abs(o - 1)).toBeLessThan(0.04)
      // O protótipo é de outra classe
      expect(volta('prototipo', pista) / base).toBeLessThan(0.97)
    }
  }, 30_000)

  it('o GT chega mais rápido no fim da reta e o hatch freia em menos metros', () => {
    const reta = (qual: keyof typeof JEITOS) => {
      const c = novoCarro(0, 0, 0, JEITOS[qual])
      for (let i = 0; i < 60 * 25; i++) simular(c, SOBE, ASFALTO, 1 / 60)
      return c.u
    }
    const freada = (qual: keyof typeof JEITOS, chuva: Chuva = 0) => {
      const c = { ...novoCarro(0, 0, 0, JEITOS[qual]), chuva }
      c.u = 45
      c.marcha = 5
      for (let i = 0; i < 60 * 10 && c.u > 1; i++) simular(c, { ...PARADO, freio: 1 }, ADERENCIA[chuva], 1 / 60)
      return c.z
    }
    expect(reta('gt')).toBeGreaterThan(reta('esportivo') + 2)
    expect(reta('hatch')).toBeLessThan(reta('esportivo') - 2)
    expect(freada('hatch')).toBeLessThan(freada('esportivo') - 2)
    expect(freada('gt')).toBeGreaterThan(freada('esportivo') + 2)
    // Quanto mais chove, mais longe freia
    for (const chuva of [1, 2, 3] as const) expect(freada('esportivo', chuva)).toBeGreaterThan(freada('esportivo', (chuva - 1) as Chuva) + 2)
  })

  it('na chuva o carro abre mais a curva, mas não roda sozinho', () => {
    const curva = (chuva: Chuva) => {
      const c = { ...novoCarro(), chuva }
      c.u = 30
      c.marcha = 4
      let atravessou = 0
      for (let i = 0; i < 120; i++) {
        simular(c, { ...PARADO, volante: 1, acelerador: 0.8 }, ADERENCIA[chuva], 1 / 60)
        atravessou = Math.max(atravessou, Math.abs(Math.atan2(c.v, c.u)))
      }
      return { virou: Math.abs(c.direcao), atravessou }
    }
    const [seco, molhado] = [curva(0), curva(2)]
    expect(molhado.virou).toBeLessThan(seco.virou * 0.95)
    expect(molhado.atravessou).toBeLessThan(0.6)
  })
})

describe('boxes', () => {
  it.each(CIRCUITOS.map((c) => [c.id, c.pista] as const))('em %s, na corrida longa, os cinco param uma vez, dentro do limite, e terminam', (_, pista) => {
    const c = criarCorrida(pista, 'medio', sorteio(11), { longa: true })
    const pilotos = c.participantes.filter((p) => p.piloto)
    let rapido = 0
    let fora = 0
    let batidas = 0
    while (pilotos.some((p) => p.chegada === null) && c.estado.tempo < 1100) {
      c.avancar(PARADO, 1 / 30)
      for (const p of pilotos) {
        if (!naFaixa(pista, p.s, p.lado)) continue
        const onde = perto(pista, p.s)
        if (onde > BOXES.de + 35 && onde < BOXES.ate - 45) rapido = Math.max(rapido, p.carro.u)
        if (foraDoAsfalto(pista, p.s, p.lado)) fora++
        if (p.impacto > 3) batidas++
      }
    }
    expect(pilotos.map((p) => p.paradas)).toEqual([1, 1, 1, 1, 1])
    expect(pilotos.every((p) => p.chegada !== null)).toBe(true)
    expect(rapido).toBeLessThan(LIMITE_DOS_BOXES + 1)
    expect(fora).toBe(0)
    expect(batidas).toBeLessThan(4)
  })

  it('o jogador só precisa apontar para a vaga: o carro para sozinho e sai com pneu novo', () => {
    const c = criarCorrida(SERRA, 'facil', sorteio(2), { classificando: false })
    const eu = c.jogador
    c.estado.contagem = 0
    const p = SERRA.ponto(0, 12)
    Object.assign(eu.carro, { x: p.x, z: p.z, direcao: p.direcao, u: 25, desgaste: 0.8 })
    Object.assign(eu, { s: 0, lado: 12 })
    for (let i = 0; i < 60 * 14 && !eu.paradas; i++) {
      const alvo = SERRA.ponto(eu.s + 12, perto(SERRA, eu.s) > 65 ? 14.6 : 12)
      const e = Math.atan2(alvo.x - eu.carro.x, alvo.z - eu.carro.z) - eu.carro.direcao
      c.avancar({ ...PARADO, acelerador: 1, volante: Math.max(-1, Math.min(1, -4 * Math.atan2(Math.sin(e), Math.cos(e)))) }, 1 / 60)
    }
    expect(eu.paradas).toBe(1)
    expect(eu.carro.desgaste).toBe(0)
    expect(Math.abs(perto(SERRA, eu.s) - vagaDe(5))).toBeLessThan(2)
    for (let i = 0; i < 60 * 2; i++) c.avancar({ ...PARADO, acelerador: 1 }, 1 / 60)
    expect(eu.carro.u).toBeGreaterThan(8)
    expect(eu.paradas).toBe(1)
  })

  it('quem não para na corrida longa leva o castigo', () => {
    const c = criarCorrida(SERRA, 'medio', sorteio(4), { longa: true })
    const p = c.participantes[0]!
    p.paraNa = 0
    while (p.chegada === null && c.estado.tempo < 900) c.avancar(PARADO, 1 / 30)
    expect(p.chegada! - c.estado.tempo).toBeCloseTo(CASTIGO, 5)
  })
})
