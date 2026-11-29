import { describe, expect, it } from 'vitest'
import { sorteioComSemente } from './jogos'
import {
  alvoDaCamera,
  CHAO,
  CONFIG,
  LARGURA,
  MONSTROS_DAS_SALAS,
  MUNDO,
  novoEstado,
  passo,
  resumoDoCastelo,
  SALAS,
  SEM_ENTRADA,
  type Entrada,
  type Estado,
} from './castelo'

const DT = 1 / 60
const S = sorteioComSemente(1)

function rodar(e: Estado, segundos: number, ent: Partial<Entrada> = {}, nivel: 'facil' | 'medio' | 'dificil' = 'facil') {
  for (let t = 0; t < segundos * 60 && !e.fim; t++) passo(e, { ...SEM_ENTRADA, ...ent }, DT, nivel, S)
  return e
}

/** Mata todos os monstros de uma sala sem mexer nas outras. */
function limparSala(e: Estado, sala: number) {
  e.inimigos = e.inimigos.filter((m) => m.sala !== sala)
}

describe('Castelo do Código', () => {
  it('a fase tem 5 salas, 4 portas fechadas e monstros em todas', () => {
    const e = novoEstado('facil')
    expect(MUNDO).toBe(LARGURA * SALAS)
    expect(e.portas).toEqual([false, false, false, false])
    for (let s = 0; s < SALAS; s++) {
      expect(e.inimigos.filter((m) => m.sala === s)).toHaveLength(MONSTROS_DAS_SALAS[s]!.length)
    }
    expect(e.inimigos.filter((m) => m.tipo === 'guardiao')).toHaveLength(1)
  })

  it('o herói anda, pula e volta ao chão', () => {
    const e = novoEstado('facil')
    const x0 = e.x
    rodar(e, 0.4, { direita: true })
    expect(e.x).toBeGreaterThan(x0)
    passo(e, { ...SEM_ENTRADA, pulo: true }, DT, 'facil', S)
    expect(e.y).toBeLessThan(CHAO)
    rodar(e, 1.5)
    expect(e.y).toBe(CHAO)
  })

  it('a porta fechada barra o caminho; limpar a sala abre', () => {
    const e = novoEstado('facil')
    e.x = LARGURA - 30
    e.inimigos = e.inimigos.map((m) => ({ ...m, vida: 99, acordou: false, x: m.x + 9999 }))
    rodar(e, 2, { direita: true })
    expect(e.x).toBeLessThanOrEqual(LARGURA - 14)
    limparSala(e, 0)
    passo(e, SEM_ENTRADA, DT, 'facil', S)
    expect(e.portas[0]).toBe(true)
    rodar(e, 2, { direita: true })
    expect(e.x).toBeGreaterThan(LARGURA)
  })

  it('o golpe machuca o monstro à frente e derrota quem tem pouca vida', () => {
    const e = novoEstado('facil')
    limparSala(e, 0)
    e.inimigos.push({ id: 900, tipo: 'morcego', x: e.x + 24, y: CHAO - 20, vida: 1, vidaMax: 1, sala: 0, acordou: true, carga: 3, dir: -1 })
    passo(e, { ...SEM_ENTRADA, ataque: true }, DT, 'facil', S)
    expect(e.inimigos.find((m) => m.id === 900)).toBeUndefined()
    expect(e.derrotados).toBe(1)
    expect(e.pontos).toBe(100)
  })

  it('um golpe só acerta o mesmo monstro uma vez', () => {
    const e = novoEstado('facil')
    limparSala(e, 0)
    e.inimigos.push({ id: 900, tipo: 'armadura', x: e.x + 26, y: CHAO, vida: 4, vidaMax: 4, sala: 0, acordou: false, carga: 3, dir: -1 })
    rodar(e, 0.2, { ataque: true })
    expect(e.inimigos.find((m) => m.id === 900)!.vida).toBe(3)
  })

  it('o golpe não alcança quem está atrás do herói', () => {
    const e = novoEstado('facil')
    limparSala(e, 0)
    e.inimigos.push({ id: 900, tipo: 'esqueleto', x: e.x - 24, y: CHAO, vida: 2, vidaMax: 2, sala: 0, acordou: false, carga: 3, dir: 1 })
    passo(e, { ...SEM_ENTRADA, ataque: true }, DT, 'facil', S)
    expect(e.inimigos.find((m) => m.id === 900)!.vida).toBe(2)
  })

  it('monstro que encosta tira uma vida e depois há invencibilidade', () => {
    const e = novoEstado('facil')
    limparSala(e, 0)
    for (let i = 0; i < 3; i++) e.inimigos.push({ id: 900 + i, tipo: 'esqueleto', x: e.x, y: CHAO, vida: 2, vidaMax: 2, sala: 0, acordou: true, carga: 3, dir: 1 })
    passo(e, SEM_ENTRADA, DT, 'facil', S)
    expect(e.vidas).toBe(CONFIG.facil.vidas - 1)
  })

  it('perder todas as vidas termina o jogo', () => {
    const e = novoEstado('facil')
    limparSala(e, 0)
    e.vidas = 1
    e.inimigos.push({ id: 900, tipo: 'esqueleto', x: e.x, y: CHAO, vida: 2, vidaMax: 2, sala: 0, acordou: true, carga: 3, dir: 1 })
    passo(e, SEM_ENTRADA, DT, 'facil', S)
    expect(e.fim).toBe('perdeu')
    expect(resumoDoCastelo(e)).toMatch(/Fim de jogo/)
  })

  it('derrotar o Guardião vence, com bônus pelas vidas que sobraram', () => {
    const e = novoEstado('facil')
    e.x = LARGURA * 4 + 60
    for (let s = 0; s < 4; s++) limparSala(e, s)
    const chefe = e.inimigos.find((m) => m.tipo === 'guardiao')!
    chefe.vida = 1
    chefe.x = e.x + 30
    chefe.acordou = false
    e.invencivelAte = 99
    passo(e, { ...SEM_ENTRADA, ataque: true }, DT, 'facil', S)
    expect(e.fim).toBe('ganhou')
    expect(e.pontos).toBe(1000 + CONFIG.facil.vidas * 200)
  })

  it('os monstros acordam quando o herói chega perto e vão atrás dele', () => {
    const e = novoEstado('facil')
    const m = e.inimigos.find((i) => i.tipo === 'esqueleto')!
    expect(m.acordou).toBe(false)
    e.x = m.x - 120
    const x0 = m.x
    rodar(e, 1)
    expect(m.acordou).toBe(true)
    expect(m.x).toBeLessThan(x0)
  })

  it('a câmera segue o herói e para nas pontas da fase', () => {
    const e = novoEstado('facil')
    expect(alvoDaCamera(e)).toBe(0)
    e.x = 900
    expect(alvoDaCamera(e)).toBe(900 - LARGURA / 2)
    e.x = MUNDO - 20
    expect(alvoDaCamera(e)).toBe(MUNDO - LARGURA)
  })

  it('os níveis ficam mais difíceis', () => {
    expect(CONFIG.dificil.vidaDoChefe).toBeGreaterThan(CONFIG.facil.vidaDoChefe)
    expect(CONFIG.dificil.velocidade).toBeGreaterThan(CONFIG.facil.velocidade)
  })

  it('o coração no chão devolve uma vida só a quem perdeu alguma', () => {
    const e = novoEstado('facil')
    const cx = e.coracoes[0]!
    e.x = cx
    e.invencivelAte = 99
    passo(e, SEM_ENTRADA, DT, 'facil', S)
    expect(e.coracoes).toContain(cx)
    e.vidas = 1
    passo(e, SEM_ENTRADA, DT, 'facil', S)
    expect(e.vidas).toBe(2)
    expect(e.coracoes).not.toContain(cx)
  })
})
