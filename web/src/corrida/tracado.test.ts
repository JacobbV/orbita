import { describe, expect, it } from 'vitest'
import { CIRCUITOS } from './circuitos'
import { LARGURA } from './pista'
import { tracar } from './tracado'

describe('traçado de corrida', () => {
  for (const { nome, pista } of CIRCUITOS)
    it(`${nome}: cabe na pista, muda de lado aos poucos e abre as curvas`, () => {
      const { lado, passo, segura } = tracar(pista)
      const n = lado.length
      let salto = 0
      let maior = 0
      let doEixo = 0
      for (let i = 0; i < n; i++) {
        salto = Math.max(salto, Math.abs(lado[(i + 1) % n]! - lado[i]!) / passo)
        const [a, b, c] = [-4, 0, 4].map((k) => pista.ponto(((i + k + n) % n) * passo, lado[(i + k + n) % n]!))
        const giro = Math.atan2(c!.x - b!.x, c!.z - b!.z) - Math.atan2(b!.x - a!.x, b!.z - a!.z)
        maior = Math.max(maior, Math.abs(Math.atan2(Math.sin(giro), Math.cos(giro))) / (4 * passo))
        doEixo = Math.max(doEixo, Math.abs(pista.curvatura(i * passo)))
      }
      expect(Math.max(...lado.map(Math.abs))).toBeLessThan(LARGURA / 2 - 1)
      expect(salto).toBeLessThan(0.3)
      expect(maior).toBeLessThan(doEixo * 0.95)
      expect(Math.min(...segura)).toBeGreaterThan(8)
      // Nenhuma freada impossível entre um ponto e o seguinte
      for (let i = 0; i < n; i++) expect(segura[i]! ** 2 - segura[(i + 1) % n]! ** 2).toBeLessThan(2 * 6.6 * passo)
    })
})
