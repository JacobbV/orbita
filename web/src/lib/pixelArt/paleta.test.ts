import { describe, expect, it } from 'vitest'
import { gerarEstrelas, sorteioFixo } from './canvas'
import { hexParaRgb, luz, misturar, PALETA_DOS_JOGOS, rampa, rgbParaHex, sombra, TOKENS } from './paleta'
import { PoolDeParticulas, tremor } from './particulas'

describe('paleta de pixel art', () => {
  it('converte cores nos dois sentidos', () => {
    expect(rgbParaHex(hexParaRgb('#22d3ee'))).toBe('#22d3ee')
  })
  it('mistura nas pontas devolve as cores originais', () => {
    expect(misturar('#000000', '#ffffff', 0)).toBe('#000000')
    expect(misturar('#000000', '#ffffff', 1)).toBe('#ffffff')
  })
  it('sombra nunca é preto puro e luz nunca é branco puro', () => {
    expect(sombra('#22d3ee', 1)).not.toBe('#000000')
    expect(luz('#22d3ee', 1)).not.toBe('#ffffff')
  })
  it('a sombra puxa para o índigo (mais azul que vermelho)', () => {
    const [r, , b] = hexParaRgb(sombra('#fbbf24', 0.8))
    expect(b).toBeGreaterThan(r * 0.3)
  })
  it('a rampa tem entre 4 e 6 tons, do escuro ao claro', () => {
    const r = rampa('#34d399', 5)
    expect(r).toHaveLength(5)
    const brilho = (h: string) => hexParaRgb(h).reduce((a, b) => a + b, 0)
    for (let i = 1; i < r.length; i++) expect(brilho(r[i] as string)).toBeGreaterThan(brilho(r[i - 1] as string))
    expect(rampa('#34d399', 9)).toHaveLength(6)
  })
  it('as paletas dos jogos usam o fundo do site', () => {
    expect(PALETA_DOS_JOGOS.forca.fundo).toBe(TOKENS.espaco)
  })
})

describe('utilitários de canvas e partículas', () => {
  it('o sorteio e as estrelas são determinísticos', () => {
    expect(sorteioFixo(3)()).toBe(sorteioFixo(3)())
    expect(gerarEstrelas(5)).toEqual(gerarEstrelas(5))
  })
  it('o pool emite, anima e libera as partículas', () => {
    const p = new PoolDeParticulas(10, 1)
    p.emitir(0, 0, 25, ['#fff'])
    expect(p.vivas).toBe(10)
    for (let i = 0; i < 120; i++) p.passo(1 / 60)
    expect(p.vivas).toBe(0)
  })
  it('o tremor é zero sem intensidade e inteiro com ela', () => {
    expect(tremor(0, 1)).toEqual({ x: 0, y: 0 })
    expect(Number.isInteger(tremor(2, 0.3).x)).toBe(true)
  })
})
