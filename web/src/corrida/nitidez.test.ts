import { describe, expect, it } from 'vitest'
import { criarNitidez } from './nitidez'

const jogar = (n: ReturnType<typeof criarNitidez>, segundos: number, quadros: number) => Array.from({ length: segundos }, () => n.segundo(quadros))

describe('nitidez que se ajusta sozinha', () => {
  it('começa na nitidez da tela, até o limite', () => {
    expect(criarNitidez(1).valor()).toBe(1)
    expect(criarNitidez(1.25).valor()).toBe(1.25)
    expect(criarNitidez(3).valor()).toBe(1.5)
  })
  it('um engasgo só não muda nada', () => {
    const n = criarNitidez(1)
    n.segundo(30)
    n.segundo(60)
    n.segundo(30)
    expect(n.valor()).toBe(1)
  })
  it('desce com o jogo lento e avisa quando chegou no fundo', () => {
    const n = criarNitidez(1.5)
    jogar(n, 2, 48)
    expect(n.valor()).toBe(1.3)
    jogar(n, 2, 30)
    expect(n.valor()).toBe(1)
    expect(jogar(n, 10, 30)).toContain('fundo')
    expect(n.valor()).toBe(0.7)
  })
  it('volta a subir com folga, mas não fica insistindo', () => {
    const n = criarNitidez(1)
    jogar(n, 2, 48)
    expect(n.valor()).toBe(0.9)
    jogar(n, 12, 60)
    expect(n.valor()).toBe(1)
    jogar(n, 2, 48)
    expect(n.valor()).toBe(0.9)
    jogar(n, 60, 60)
    expect(n.valor()).toBe(0.9)
    jogar(n, 40, 60)
    expect(n.valor()).toBe(1)
  })
})
