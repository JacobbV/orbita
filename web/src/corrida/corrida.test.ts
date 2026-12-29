import { describe, expect, it } from 'vitest'
import { bater, criarCorrida, NIVEIS, VOLTAS, type Nivel } from './corrida'
import { CIRCUITOS } from './circuitos'
import { novoCarro, simular, type Comandos } from './fisica'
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
