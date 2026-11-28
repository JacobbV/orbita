import { describe, expect, it } from 'vitest'
import { LADO_PECA, pecaPixels, pecaRetangulos } from './xadrez'
import type { Tipo } from '../lib/xadrez'

const TIPOS: Tipo[] = ['p', 'n', 'b', 'r', 'q', 'k']

describe('peças do xadrez espacial', () => {
  it('cada tipo e equipe tem desenho 14×14 próprio', () => {
    const vistas = new Set<string>()
    for (const t of TIPOS) {
      for (const c of ['b', 'p'] as const) {
        const g = pecaPixels(t, c)
        expect(g).toHaveLength(LADO_PECA)
        expect(g.every((l) => l.length === LADO_PECA)).toBe(true)
        expect(g.flat().some(Boolean)).toBe(true)
        vistas.add(JSON.stringify(g))
      }
    }
    expect(vistas.size).toBe(12)
  })
  it('os retângulos cobrem exatamente os pixels pintados', () => {
    for (const t of TIPOS) expect(pecaRetangulos(t, 'b').reduce((s, r) => s + r.w, 0)).toBe(pecaPixels(t, 'b').flat().filter(Boolean).length)
  })
})
