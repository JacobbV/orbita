import { describe, expect, it } from 'vitest'
import { lerNomeDaApostila, validarApostila } from './apostilaUnidade'

describe('lerNomeDaApostila', () => {
  it('lê sigla e unidade em romano ou número', () => {
    expect(lerNomeDaApostila('DAW_Unidade_IV_Aulas.pdf')).toEqual({ sigla: 'DAW', unidade: 4 })
    expect(lerNomeDaApostila('alg_unidade_ii.pdf')).toEqual({ sigla: 'ALG', unidade: 2 })
    expect(lerNomeDaApostila('ALG_Unidade_3.pdf')).toEqual({ sigla: 'ALG', unidade: 3 })
  })
  it('recusa nomes fora do padrão', () => {
    expect(lerNomeDaApostila('apostila.pdf')).toBeNull()
    expect(lerNomeDaApostila('ALG_Unidade_XX.pdf')).toBeNull()
  })
})

describe('validarApostila', () => {
  it('aceita PDF e recusa o resto', () => {
    expect(validarApostila(new File(['x'], 'a.pdf', { type: 'application/pdf' }))).toBeNull()
    expect(validarApostila(new File(['x'], 'a.html'))).toMatch(/pdf/)
    expect(validarApostila(new File([], 'a.pdf'))).toMatch(/vazio/)
  })
})
