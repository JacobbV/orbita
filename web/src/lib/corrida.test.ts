import { GARAGEM_VAZIA, melhoriasDe, nivelDoPiloto, pistaAberta, temCarro, travaDoCarro } from './corridaGaragem'
import { carroPorId, CARROS, comMelhorias, curvaEm, formatarTempo, giroEm, lugar, novaCorrida, PASSO, passo, pistaDoNivel, pontosDaCorrida, resultado, SEM_ENTRADA, VOLTAS, type Entrada, type Estado } from './corrida'
import { NIVEIS, sorteioComSemente, type NivelDoJogo } from './jogos'

function largar(nivel: NivelDoJogo = 'facil', semente = 1) {
  const sorteio = sorteioComSemente(semente)
  const e = novaCorrida(nivel, carroPorId('ciano'), sorteio)
  const andar = (segundos: number, ent: Partial<Entrada> = {}) => {
    for (let i = 0; i < Math.round(segundos / PASSO) && !e.fim; i++) passo(e, { ...SEM_ENTRADA, ...ent }, PASSO, sorteio)
  }
  return { e, andar }
}

/** Segura o carro no meio da pista. */
function noMeio(e: Estado): Entrada {
  const erro = curvaEm(pistaDoNivel(e.nivel), e.eu.s + 15) * 20 - e.eu.faixa
  return { ...SEM_ENTRADA, direita: erro > 0.08, esquerda: erro < -0.08 }
}

describe('Pistas da corrida', () => {
  it('toda pista fecha a volta, respeita a curva máxima e tem itens dentro dela', () => {
    for (const n of NIVEIS) {
      const p = pistaDoNivel(n)
      expect(giroEm(p, 0)).toBe(0)
      expect(giroEm(p, p.metros - 0.001)).toBeCloseTo(1, 1)
      expect(Math.max(...p.curvas.map(Math.abs))).toBeLessThanOrEqual(0.0125)
      for (const it of p.itens) {
        expect(it.s).toBeLessThan(p.metros)
        expect(Math.abs(it.faixa)).toBeLessThan(1)
      }
    }
  })

  it('só o difícil tem pedras, e nenhuma em cima de moeda', () => {
    expect(pistaDoNivel('facil').itens.some((i) => i.tipo === 'pedra')).toBe(false)
    const itens = pistaDoNivel('dificil').itens
    const pedras = itens.filter((i) => i.tipo === 'pedra')
    expect(pedras.length).toBeGreaterThan(3)
    for (const p of pedras) expect(itens.some((i) => i !== p && Math.abs(i.s - p.s) < 15)).toBe(false)
  })
})

describe('Carros', () => {
  it('entre os de graça nenhum é melhor que o outro: a soma é a mesma', () => {
    expect(new Set(CARROS.filter((c) => c.preco === 0).map((c) => c.velocidade + c.aceleracao + c.curva)).size).toBe(1)
  })
  it('carro desconhecido vira o primeiro', () => {
    expect(carroPorId('foguete')).toBe(CARROS[0])
    expect(carroPorId(null)).toBe(CARROS[0])
  })
})

describe('Corrida', () => {
  it('ninguém anda na contagem; depois o carro acelera sozinho', () => {
    const { e, andar } = largar()
    andar(2.9)
    expect(e.eu.v).toBe(0)
    expect(e.tempo).toBe(0)
    andar(3)
    expect(e.eu.v).toBeGreaterThan(20)
    expect(lugar(e)).toBeGreaterThan(1)
  })

  it('freio diminui e turbo aumenta a velocidade, gastando a barra', () => {
    const { e, andar } = largar()
    e.rivais = []
    for (let i = 0; i < 12 * 60; i++) passo(e, noMeio(e), PASSO)
    const cheia = e.eu.v
    const barra = e.turbo
    for (let i = 0; i < 60; i++) passo(e, { ...noMeio(e), turbo: true }, PASSO)
    expect(e.eu.v).toBeGreaterThan(cheia)
    expect(e.turbo).toBeLessThan(barra)
    andar(0.8, { freio: true })
    expect(e.eu.v).toBeLessThan(cheia * 0.7)
  })

  it('fora da pista o carro perde velocidade', () => {
    const { e, andar } = largar()
    e.rivais = []
    andar(12, { direita: true })
    expect(e.eu.faixa).toBeGreaterThan(1.08)
    expect(e.eu.v).toBeLessThan(26)
  })

  it('bater num rival tira velocidade e conta uma batida só', () => {
    const { e, andar } = largar()
    andar(3)
    const r = e.rivais[0]!
    e.rivais = [r]
    Object.assign(e.eu, { s: 300, faixa: 0, v: 55 })
    Object.assign(r, { s: 303, faixa: 0, v: 30 })
    andar(0.2)
    expect(e.batidas).toBe(1)
    expect(e.eu.v).toBeLessThan(35)
  })

  it('pega cada moeda uma vez por volta', () => {
    const { e, andar } = largar()
    andar(3)
    e.rivais = []
    const moeda = pistaDoNivel('facil').itens.find((i) => i.tipo === 'moeda')!
    Object.assign(e.eu, { s: moeda.s - 1, faixa: moeda.faixa, v: 30 })
    andar(0.1)
    expect(e.moedas).toBe(1)
    Object.assign(e.eu, { s: moeda.s - 1, faixa: moeda.faixa, v: 30 })
    andar(0.1)
    expect(e.moedas).toBe(1)
  })

  it('termina depois de 3 voltas, com 6 pilotos em ordem de tempo', () => {
    for (const n of NIVEIS) {
      const { e } = largar(n, 7)
      const sorteio = sorteioComSemente(7)
      for (let i = 0; i < 60 * 400 && !e.fim; i++) passo(e, noMeio(e), PASSO, sorteio)
      expect(e.fim).toBe(true)
      expect(e.voltas).toHaveLength(VOLTAS)
      const r = resultado(e)
      expect(r.classificacao.map((l) => l.lugar)).toEqual([1, 2, 3, 4, 5, 6])
      const tempos = r.classificacao.map((l) => l.tempo)
      expect(tempos).toEqual([...tempos].sort((a, b) => a - b))
      expect(r.lugar).toBe(r.classificacao.find((l) => l.ehVoce)?.lugar)
      expect(r.tempo).toBeCloseTo(e.voltas.reduce((t, v) => t + v, 0), 5)
      expect(new Set(r.classificacao.map((l) => l.cor)).size).toBe(6)
    }
  })
})

describe('Pontos e tempo', () => {
  it('lugar melhor, tempo menor e menos batidas valem mais', () => {
    const p = (l: number, t: number, m = 0, b = 0) => pontosDaCorrida('facil', l, t, m, b)
    expect(p(1, 110)).toBeGreaterThan(p(2, 110))
    expect(p(1, 100)).toBeGreaterThan(p(1, 110))
    expect(p(1, 110, 5)).toBeGreaterThan(p(1, 110))
    expect(p(1, 110, 0, 3)).toBeLessThan(p(1, 110))
    expect(p(6, 999, 0, 500)).toBe(50)
  })
  it('mostra minutos, segundos e décimos', () => {
    expect(formatarTempo(114.25)).toBe('01:54.2')
    expect(formatarTempo(9.99)).toBe('00:09.9')
    expect(formatarTempo(0)).toBe('00:00.0')
  })
})

describe('Modelos, melhorias e pistas novas', () => {
  it('o Bigfoot passa por cima das pedras e anda fora da pista', () => {
    const sorteio = sorteioComSemente(2)
    const e = novaCorrida('asteroides', carroPorId('bigfoot'), sorteio)
    e.contagem = 0
    e.rivais = []
    const rocha = pistaDoNivel('asteroides').itens.find((i) => i.tipo === 'pedra')!
    Object.assign(e.eu, { s: rocha.s - 1, faixa: rocha.faixa, v: 40 })
    for (let i = 0; i < 5; i++) passo(e, SEM_ENTRADA, PASSO, sorteio)
    expect(e.batidas).toBe(0)
    Object.assign(e.eu, { faixa: 1.4, v: 40 })
    for (let i = 0; i < 60; i++) passo(e, SEM_ENTRADA, PASSO, sorteio)
    expect(e.eu.v).toBeGreaterThan(35)
  })

  it('melhoria soma no atributo, e a garagem lê os degraus em ordem', () => {
    const g = { ...GARAGEM_VAZIA, comprados: ['melhoria:ciano:curva:1', 'melhoria:ciano:curva:2', 'melhoria:ciano:freio:1'] }
    expect(melhoriasDe(g, 'ciano')).toEqual({ velocidade: 0, aceleracao: 0, curva: 2, frenagem: 0 })
    expect(comMelhorias(carroPorId('ciano'), melhoriasDe(g, 'ciano')).curva).toBe(9)
  })

  it('nível de piloto abre pistas e libera a compra', () => {
    expect(nivelDoPiloto(0)).toEqual({ nivel: 1, faltam: 3000 })
    expect(nivelDoPiloto(8000).nivel).toBe(3)
    expect(nivelDoPiloto(99999)).toEqual({ nivel: 6, faltam: null })
    expect(pistaAberta(GARAGEM_VAZIA, 'orion')).toBe(false)
    expect(temCarro(GARAGEM_VAZIA, carroPorId('hatch'))).toBe(false)
    expect(travaDoCarro({ ...GARAGEM_VAZIA, pontos: 8000 }, carroPorId('bigfoot'))).toBe('Precisa de 3 medalhas de ouro')
  })

  it('cada carro termina a corrida em cada pista nova', () => {
    for (const pista of ['orion', 'gelo', 'buraco'] as const)
      for (const carro of CARROS) {
        const sorteio = sorteioComSemente(5)
        const e = novaCorrida(pista, carro, sorteio)
        for (let i = 0; i < 60 * 500 && !e.fim; i++) passo(e, noMeio(e), PASSO, sorteio)
        expect(e.fim, `${pista} ${carro.id}`).toBe(true)
      }
  })
})
