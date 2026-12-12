import { describe, expect, it } from 'vitest'

// Chaves sem par num .css engolem o estilo de todos os arquivos juntados depois dele no pacote.
const arquivos = import.meta.glob('../**/*.css', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

describe('arquivos CSS', () => {
  it('encontra os arquivos de estilo', () => {
    expect(Object.keys(arquivos).length).toBeGreaterThan(10)
  })

  for (const [caminho, texto] of Object.entries(arquivos)) {
    it(`${caminho} tem todas as chaves fechadas`, () => {
      const semComentarios = texto.replace(/\/\*[\s\S]*?\*\//g, '')
      let saldo = 0
      for (const c of semComentarios) {
        if (c === '{') saldo++
        if (c === '}') saldo--
        expect(saldo).toBeGreaterThanOrEqual(0)
      }
      expect(saldo).toBe(0)
    })
  }
})
