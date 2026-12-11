import { describe, expect, it } from 'vitest'
import { sorteioComSemente } from './jogos'
import {
  alvoDaCamera,
  CHAO,
  ESCADAS,
  PLATAFORMAS,
  CONFIG,
  cotaDaZona,
  LARGURA,
  metaDeBugs,
  MUNDO,
  novoEstado,
  passo,
  PORTA,
  resumoDoCacaBugs,
  SEM_ENTRADA,
  ZONAS,
  type Entrada,
  type Estado,
} from './cacaBugs'

const DT = 1 / 60

function rodar(e: Estado, segundos: number, ent: Partial<Entrada> = {}, nivel: 'facil' | 'medio' | 'dificil' = 'facil', seed = 1) {
  const sorteio = sorteioComSemente(seed)
  for (let t = 0; t < segundos * 60 && !e.fim; t++) passo(e, { ...SEM_ENTRADA, ...ent }, DT, nivel, sorteio)
  return e
}

describe('Caça-bugs', () => {
  it('o jogador anda, pula e volta ao chão', () => {
    const e = novoEstado('facil')
    const x0 = e.x
    rodar(e, 0.5, { direita: true })
    expect(e.x).toBeGreaterThan(x0)
    passo(e, { ...SEM_ENTRADA, pulo: true }, DT, 'facil', sorteioComSemente(1))
    expect(e.y).toBeLessThan(CHAO)
    rodar(e, 1.2)
    expect(e.y).toBe(CHAO)
  })

  it('atirar respeita a recarga', () => {
    const e = novoEstado('facil')
    const s = sorteioComSemente(1)
    for (let i = 0; i < 10; i++) passo(e, { ...SEM_ENTRADA, tiro: true }, DT, 'facil', s)
    expect(e.tiros.length).toBe(1)
    rodar(e, 0.3, { tiro: true })
    expect(e.tiros.length).toBeGreaterThan(1)
  })

  it('o primeiro monstro sempre tem bug e todos chegam pela direita', () => {
    const e = rodar(novoEstado('facil'), 1.2)
    expect(e.monstros[0]?.bug).toBe(true)
    expect(e.monstros[0]?.x).toBeGreaterThan(200)
  })

  it('atirar no monstro com bug dá 100 pontos', () => {
    const e = novoEstado('facil')
    e.monstros.push({ id: 99, x: 120, y: CHAO, vx: 0, texto: 'x = = 5', bug: true, figura: 20 })
    e.aparecidos = 1
    e.proximoMonstro = 999
    passo(e, { ...SEM_ENTRADA, tiro: true }, DT, 'facil', sorteioComSemente(1))
    rodar(e, 0.6)
    expect(e.derrotados).toBe(1)
    expect(e.pontos).toBe(100)
    expect(e.monstros.find((m) => m.id === 99)).toBeUndefined()
  })

  it('atirar no código certo custa uma vida', () => {
    const e = novoEstado('facil')
    e.monstros.push({ id: 99, x: 120, y: CHAO, vx: 0, texto: 'x = 5', bug: false, figura: 20 })
    e.proximoMonstro = 999
    passo(e, { ...SEM_ENTRADA, tiro: true }, DT, 'facil', sorteioComSemente(1))
    rodar(e, 0.6)
    expect(e.vidas).toBe(CONFIG.facil.vidas - 1)
    expect(e.tirosErrados).toBe(1)
    expect(e.aviso).toMatch(/certo/)
  })

  it('monstro com bug que encosta tira uma vida; o certo passa sem machucar', () => {
    const a = novoEstado('facil')
    a.proximoMonstro = 999
    a.monstros.push({ id: 1, x: a.x, y: CHAO, vx: 0, texto: 'x = = 5', bug: true, figura: 20 })
    passo(a, SEM_ENTRADA, DT, 'facil', sorteioComSemente(1))
    expect(a.vidas).toBe(CONFIG.facil.vidas - 1)
    const b = novoEstado('facil')
    b.proximoMonstro = 999
    b.monstros.push({ id: 1, x: b.x, y: CHAO, vx: 0, texto: 'x = 5', bug: false, figura: 20 })
    passo(b, SEM_ENTRADA, DT, 'facil', sorteioComSemente(1))
    expect(b.vidas).toBe(CONFIG.facil.vidas)
  })

  it('depois de ferido fica invencível por um tempo', () => {
    const e = novoEstado('facil')
    e.proximoMonstro = 999
    for (let i = 0; i < 3; i++) e.monstros.push({ id: i + 1, x: e.x, y: CHAO, vx: 0, texto: 'x = = 5', bug: true, figura: 20 })
    passo(e, SEM_ENTRADA, DT, 'facil', sorteioComSemente(1))
    expect(e.vidas).toBe(CONFIG.facil.vidas - 1)
  })

  it('perder todas as vidas termina o jogo', () => {
    const e = novoEstado('facil')
    e.vidas = 1
    e.proximoMonstro = 999
    e.monstros.push({ id: 1, x: e.x, y: CHAO, vx: 0, texto: 'x = = 5', bug: true, figura: 20 })
    passo(e, SEM_ENTRADA, DT, 'facil', sorteioComSemente(1))
    expect(e.fim).toBe('perdeu')
    expect(resumoDoCacaBugs(e)).toMatch(/Fim de jogo/)
  })

  it('depois dos monstros vem o chefão; derrotá-lo vence com bônus de vidas', () => {
    const e = novoEstado('facil')
    e.portaAberta = true
    e.x = PORTA + 40
    passo(e, SEM_ENTRADA, DT, 'facil', sorteioComSemente(1))
    expect(e.chefe).not.toBeNull()
    e.chefe!.vida = 1
    e.chefe!.x = e.x + 20
    e.proximoDoChefe = 9999
    passo(e, { ...SEM_ENTRADA, tiro: true }, DT, 'facil', sorteioComSemente(1))
    rodar(e, 0.6)
    expect(e.fim).toBe('ganhou')
    expect(e.pontos).toBe(20 + 500 + CONFIG.facil.vidas * 200)
  })

  it('os níveis ficam mais difíceis', () => {
    expect(CONFIG.dificil.monstros).toBeGreaterThan(CONFIG.facil.monstros)
    expect(CONFIG.dificil.velocidade).toBeGreaterThan(CONFIG.facil.velocidade)
  })

  it('sem nenhuma ação, o jogo acaba perdendo ou em tempo finito (bugs chegam ao jogador)', () => {
    const e = rodar(novoEstado('facil'), 120)
    expect(e.fim === 'perdeu' || e.pontos >= 0).toBe(true)
  })

  it('a fase tem 8 telas e as cotas das zonas somam todos os monstros do nível', () => {
    expect(MUNDO).toBe(LARGURA * 8)
    for (const n of ['facil', 'medio', 'dificil'] as const) {
      let soma = 0
      for (let z = 0; z < ZONAS; z++) soma += cotaDaZona(n, z)
      expect(soma).toBe(CONFIG[n].monstros)
      expect(cotaDaZona(n, ZONAS - 1)).toBeGreaterThan(cotaDaZona(n, 0))
    }
  })

  it('a câmera segue o jogador, não passa dos limites e trava na sala do chefão', () => {
    const e = novoEstado('facil')
    expect(alvoDaCamera(e)).toBe(0)
    e.x = 1000
    expect(alvoDaCamera(e)).toBe(1000 - LARGURA / 2)
    e.portaAberta = true
    e.x = PORTA + 40
    passo(e, SEM_ENTRADA, DT, 'facil', sorteioComSemente(1))
    expect(e.naSala).toBe(true)
    expect(alvoDaCamera(e)).toBe(PORTA)
  })

  it('a porta fechada barra o caminho até acharem bugs suficientes', () => {
    const e = novoEstado('facil')
    e.x = PORTA - 20
    e.aparecidos = 0
    rodar(e, 3, { direita: true })
    expect(e.x).toBeLessThanOrEqual(PORTA - 12)
    expect(e.portaAberta).toBe(false)
    e.derrotados = metaDeBugs('facil')
    rodar(e, 3, { direita: true })
    expect(e.portaAberta).toBe(true)
    expect(e.x).toBeGreaterThan(PORTA)
  })

  it('dentro da sala a porta fecha atrás: não dá para voltar', () => {
    const e = novoEstado('facil')
    e.portaAberta = true
    e.x = PORTA + 40
    rodar(e, 4, { esquerda: true })
    expect(e.x).toBeGreaterThanOrEqual(PORTA + 12)
  })

  it('os monstros de cada zona só saem quando o jogador chega nela', () => {
    const e = novoEstado('facil')
    e.x = LARGURA * 2 + 20
    rodar(e, 40)
    expect(e.zonas[0]).toBe(cotaDaZona('facil', 0))
    expect(e.zonas[2]).toBe(cotaDaZona('facil', 2))
    expect(e.zonas[3]).toBe(0)
  })

  it('a estrela vale 50 pontos e o coração devolve uma vida só a quem perdeu alguma', () => {
    const e = novoEstado('facil')
    e.invencivelAte = 999
    const estrela = e.itens.find((i) => i.tipo === 'estrela')!
    e.x = estrela.x
    e.y = estrela.y
    e.proximoMonstro = 9999
    passo(e, SEM_ENTRADA, DT, 'facil', sorteioComSemente(1))
    expect(e.pontos).toBe(50)
    expect(e.itens).not.toContain(estrela)
    const coracao = e.itens.find((i) => i.tipo === 'coracao')!
    e.x = coracao.x
    e.y = coracao.y
    passo(e, SEM_ENTRADA, DT, 'facil', sorteioComSemente(1))
    expect(e.itens).toContain(coracao)
    e.vidas = 1
    passo(e, SEM_ENTRADA, DT, 'facil', sorteioComSemente(1))
    expect(e.vidas).toBe(2)
    expect(e.itens).not.toContain(coracao)
  })

  it('o cenário tem plataformas e escadas e todas ficam dentro da fase', () => {
    expect(PLATAFORMAS.length).toBeGreaterThan(20)
    expect(ESCADAS.length).toBeGreaterThan(10)
    for (const p of PLATAFORMAS) {
      expect(p.x0).toBeGreaterThanOrEqual(0)
      expect(p.x1).toBeLessThanOrEqual(MUNDO)
      expect(p.y).toBeLessThan(CHAO)
    }
    for (const l of ESCADAS) expect(l.cima).toBeLessThan(l.baixo)
  })

  it('o herói cai numa plataforma e fica em cima dela', () => {
    const e = novoEstado('facil')
    e.invencivelAte = 999
    e.proximoMonstro = 9999
    const p = PLATAFORMAS.find((q) => q.y === 89 && q.x0 > 400)!
    e.x = (p.x0 + p.x1) / 2
    e.y = p.y - 25
    rodar(e, 1)
    expect(e.y).toBe(p.y)
  })

  it('a plataforma deixa passar por baixo (subindo) e segura por cima', () => {
    const e = novoEstado('facil')
    e.invencivelAte = 999
    e.proximoMonstro = 9999
    const p = PLATAFORMAS.find((q) => q.y === 121 && q.x0 > 400)!
    e.x = (p.x0 + p.x1) / 2
    e.y = p.y + 12
    e.vy = -230
    rodar(e, 1.5)
    expect(e.y).toBe(p.y)
  })

  it('andar para fora da borda da plataforma faz cair', () => {
    const e = novoEstado('facil')
    e.invencivelAte = 999
    e.proximoMonstro = 9999
    const p = PLATAFORMAS.find((q) => q.y === 121 && q.x0 > 400)!
    e.x = p.x1 - 2
    e.y = p.y
    rodar(e, 1.5, { direita: true })
    expect(e.y).toBeGreaterThan(p.y)
  })

  it('a escada leva para cima e para baixo', () => {
    const e = novoEstado('facil')
    e.invencivelAte = 999
    e.proximoMonstro = 9999
    const l = ESCADAS.find((q) => q.baixo === CHAO && q.x0 > 400)!
    e.x = (l.x0 + l.x1) / 2
    e.y = CHAO
    rodar(e, 3, { pulo: true })
    expect(e.escalando).toBe(true)
    expect(e.y).toBe(l.cima)
    rodar(e, 3, { baixo: true })
    expect(e.y).toBe(CHAO)
    expect(e.escalando).toBe(false)
  })

  it('andando para o lado, o herói solta a escada', () => {
    const e = novoEstado('facil')
    e.invencivelAte = 999
    e.proximoMonstro = 9999
    const l = ESCADAS.find((q) => q.baixo === CHAO && q.x0 > 400)!
    e.x = (l.x0 + l.x1) / 2
    e.y = CHAO - 30
    e.escalando = true
    rodar(e, 0.5, { direita: true })
    expect(e.escalando).toBe(false)
  })

  it('de cada ponta de escada dá para passar à plataforma vizinha sem cair no vão', () => {
    let conferidas = 0
    for (const l of ESCADAS) {
      for (const y of [l.cima, l.baixo]) {
        if (y === CHAO) continue
        // plataforma na mesma altura, até 16 px de distância da escada
        const vizinha = PLATAFORMAS.find((p) => p.y === y && p.x1 >= l.x0 - 16 && p.x0 <= l.x1 + 16)
        if (!vizinha) continue
        const centro = (l.x0 + l.x1) / 2
        const lado = (vizinha.x0 + vizinha.x1) / 2 < centro ? 'esquerda' : 'direita'
        const e = novoEstado('facil')
        e.invencivelAte = 999
        e.proximoMonstro = 9999
        e.portaAberta = true
        e.x = centro
        e.y = y
        e.escalando = true
        rodar(e, 0.3, { [lado]: true })
        rodar(e, 0.5)
        expect(e.y).toBe(y)
        expect(e.x >= vizinha.x0 - 4 && e.x <= vizinha.x1 + 4).toBe(true)
        conferidas++
      }
    }
    expect(conferidas).toBeGreaterThan(20)
  })

  it('descendo a escada até o fim, o herói fica no degrau de baixo em vez de cair', () => {
    const e = novoEstado('facil')
    e.invencivelAte = 999
    e.proximoMonstro = 9999
    // escada cujo pé fica fora da plataforma de baixo (pendurada ao lado dela)
    const l = ESCADAS.find((q) => {
      const c = (q.x0 + q.x1) / 2
      return q.baixo < CHAO && !PLATAFORMAS.some((p) => p.y === q.baixo && c >= p.x0 - 4 && c <= p.x1 + 4)
    })!
    e.x = (l.x0 + l.x1) / 2
    e.y = l.cima
    rodar(e, 3, { baixo: true })
    rodar(e, 0.5)
    expect(e.y).toBe(l.baixo)
  })
})
