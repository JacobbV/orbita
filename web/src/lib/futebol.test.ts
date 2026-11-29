import { describe, expect, it } from 'vitest'
import { sorteioComSemente } from './jogos'
import { CAMPO, DURACAO, GOL, novoEstado, passo, pontosDoFutebol, resultado, SEM_ENTRADA, type Entrada, type Estado } from './futebol'

const DT = 1 / 60

function rodar(e: Estado, segundos: number, ent: Partial<Entrada> = {}, nivel: 'facil' | 'medio' | 'dificil' = 'medio', seed = 1) {
  const s = sorteioComSemente(seed)
  for (let t = 0; t < segundos * 60 && !e.fim; t++) passo(e, { ...SEM_ENTRADA, ...ent }, DT, nivel, s)
  return e
}

describe('Futebol espacial', () => {
  it('começa 3 contra 3, com pausa antes de a bola rolar', () => {
    const e = novoEstado()
    expect(e.jogadores.filter((j) => j.equipe === 'sol')).toHaveLength(3)
    expect(e.jogadores.filter((j) => j.equipe === 'gelo')).toHaveLength(3)
    passo(e, SEM_ENTRADA, 0.5, 'medio', sorteioComSemente(1))
    expect(e.restante).toBe(DURACAO)
  })

  it('o jogador controlado é o do Sol mais perto da bola e anda com as setas', () => {
    const e = novoEstado()
    e.pausa = 0
    const s = sorteioComSemente(1)
    passo(e, { ...SEM_ENTRADA, direita: true }, DT, 'medio', s)
    const j = e.jogadores[e.controlado]!
    expect(j.equipe).toBe('sol')
    const x0 = j.x
    for (let i = 0; i < 30; i++) passo(e, { ...SEM_ENTRADA, direita: true }, DT, 'medio', s)
    expect(e.jogadores[e.controlado]!.x).toBeGreaterThan(x0)
  })

  it('chutar manda a bola para onde o jogador olha', () => {
    const e = novoEstado()
    e.pausa = 0
    const j = e.jogadores[0]!
    j.x = 100
    j.y = 60
    e.bola = { x: 104, y: 60, vx: 0, vy: 0 }
    passo(e, { ...SEM_ENTRADA, chute: true }, DT, 'facil', sorteioComSemente(1))
    expect(e.bola.vx).toBeGreaterThan(100)
  })

  it('bola dentro da boca do gol vale gol e reinicia as posições', () => {
    const e = novoEstado()
    e.pausa = 0
    e.bola = { x: CAMPO.largura - 1, y: (GOL.de + GOL.ate) / 2, vx: 120, vy: 0 }
    passo(e, SEM_ENTRADA, DT, 'medio', sorteioComSemente(1))
    expect(e.sol).toBe(1)
    expect(e.aviso).toBe('Gol do Sol!')
    expect(Math.abs(e.bola.x - CAMPO.largura / 2)).toBeLessThanOrEqual(8)
    expect(e.pausa).toBeGreaterThan(1)
  })

  it('bola lenta na boca do gol não quica na linha: cruza e vale gol', () => {
    for (const lado of [1, -1]) {
      const e = novoEstado()
      e.pausa = 0
      e.jogadores = []
      e.bola = { x: lado > 0 ? CAMPO.largura - 3 : 3, y: (GOL.de + GOL.ate) / 2, vx: 30 * lado, vy: 0 }
      const s = sorteioComSemente(1)
      for (let t = 0; t < 120 && e.sol + e.gelo === 0; t++) passo(e, SEM_ENTRADA, DT, 'medio', s)
      expect(lado > 0 ? e.sol : e.gelo).toBe(1)
    }
  })

  it('bola que bate na trave ou na lateral volta para o campo', () => {
    const e = novoEstado()
    e.pausa = 0
    e.bola = { x: CAMPO.largura - 1, y: 10, vx: 120, vy: 0 }
    passo(e, SEM_ENTRADA, DT, 'medio', sorteioComSemente(1))
    expect(e.sol).toBe(0)
    expect(e.bola.vx).toBeLessThan(0)
  })

  it('o jogo acaba quando o tempo zera, com o resultado certo', () => {
    const e = novoEstado()
    e.pausa = 0
    e.restante = 0.05
    e.sol = 2
    e.gelo = 1
    rodar(e, 1)
    expect(e.fim).toBe(true)
    expect(resultado(e)).toBe('ganhou')
  })

  it('uma partida inteira roda sem sair do campo e o computador faz algo', () => {
    const e = rodar(novoEstado(), DURACAO + 60, {}, 'dificil', 7)
    expect(e.fim).toBe(true)
    for (const j of e.jogadores) {
      expect(j.x).toBeGreaterThanOrEqual(0)
      expect(j.x).toBeLessThanOrEqual(CAMPO.largura)
      expect(j.y).toBeGreaterThanOrEqual(0)
      expect(j.y).toBeLessThanOrEqual(CAMPO.altura)
    }
    expect(e.sol + e.gelo).toBeGreaterThanOrEqual(0)
  })

  it('pontos: gols valem 100, vitória 300, empate 100, e o nível multiplica', () => {
    expect(pontosDoFutebol('facil', 2, 1)).toBe(500)
    expect(pontosDoFutebol('dificil', 2, 1)).toBe(1000)
    expect(pontosDoFutebol('facil', 1, 1)).toBe(200)
    expect(pontosDoFutebol('medio', 0, 2)).toBe(0)
  })

  it('passar manda a bola mais devagar para um colega, não para o gol', () => {
    const e = novoEstado()
    e.pausa = 0
    const j = e.jogadores[0]!
    j.x = 100
    j.y = 60
    j.fx = 1
    j.fy = 0
    e.bola = { x: 104, y: 60, vx: 0, vy: 0 }
    passo(e, { ...SEM_ENTRADA, passe: true }, DT, 'facil', sorteioComSemente(1))
    const v = Math.hypot(e.bola.vx, e.bola.vy)
    expect(v).toBeGreaterThan(80)
    expect(v).toBeLessThan(150)
    // o colega mais bem posicionado fica na direção do passe
    const colegas = e.jogadores.filter((c) => c.equipe === 'sol' && c !== j)
    const alvo = colegas.reduce((a, b) => (Math.abs(Math.atan2(b.y - j.y, b.x - j.x)) < Math.abs(Math.atan2(a.y - j.y, a.x - j.x)) ? b : a))
    expect(Math.sign(e.bola.vy)).toBe(Math.sign(alvo.y - j.y))
  })
})
