import { describe, expect, it } from 'vitest'
import { desenhoDoChefe } from '../lib/desenhoDoChefe'
import { ARTES_DOS_CHEFES, arteDoChefe, chaveDoChefe, CORES_DOS_CHEFES } from './chefes'

describe('desenhos dos chefes', () => {
  it('cada desenho tem 64 linhas de 64 colunas e só cores conhecidas', () => {
    for (const arte of ARTES_DOS_CHEFES) {
      expect(arte.linhas, arte.chave).toHaveLength(64)
      for (const linha of arte.linhas) {
        expect(linha, arte.chave).toHaveLength(64)
        for (const ch of linha) {
          if (ch !== '.') expect(CORES_DOS_CHEFES[ch], `${arte.chave}: letra ${ch}`).toBeDefined()
        }
      }
    }
  })

  it('acha a arte pelo nome, sem ligar para acento, caixa ou espaços', () => {
    expect(chaveDoChefe('  Kraken   Assíncrono ')).toBe('kraken assincrono')
    expect(arteDoChefe('Hidra do If')?.chave).toBe('hidra do if')
    expect(arteDoChefe('BUGZILLA')?.chave).toBe('bugzilla')
  })

  it('chefe sem desenho próprio usa o chefão roxo de 32 px', () => {
    expect(arteDoChefe('Nome inventado pelo professor')).toBeNull()
    expect(desenhoDoChefe('Nome inventado pelo professor').lado).toBe(32)
    expect(desenhoDoChefe(undefined).lado).toBe(32)
  })

  it('chefe com desenho usa o quadro de 64 px', () => {
    expect(desenhoDoChefe('Colosso de Matrizes').lado).toBe(64)
    expect(desenhoDoChefe('Colosso de Matrizes').retangulos.length).toBeGreaterThan(100)
  })
})
