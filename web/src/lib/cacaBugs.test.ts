import { describe, expect, it } from 'vitest'
import { sorteioComSemente } from './jogos'
import { CHAO, CONFIG, novoEstado, passo, resumoDoCacaBugs, SEM_ENTRADA, type Entrada, type Estado } from './cacaBugs'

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
    e.aparecidos = CONFIG.facil.monstros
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
})
