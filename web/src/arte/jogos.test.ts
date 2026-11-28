import { describe, expect, it } from 'vitest'
import { figuraPixels, figuraRetangulos, LADO_FIGURA, TOTAL_DE_FIGURAS } from './jogos'

describe('figuras dos jogos', () => {
  it('são 36, todas 16×16 e todas diferentes', () => {
    const vistas = new Set<string>()
    for (let i = 0; i < TOTAL_DE_FIGURAS; i++) {
      const g = figuraPixels(i)
      expect(g).toHaveLength(LADO_FIGURA)
      expect(g.every((l) => l.length === LADO_FIGURA)).toBe(true)
      expect(g.flat().some(Boolean)).toBe(true)
      vistas.add(JSON.stringify(g))
    }
    expect(vistas.size).toBe(TOTAL_DE_FIGURAS)
  })
  it('os retângulos do SVG cobrem exatamente os pixels pintados', () => {
    for (let i = 0; i < TOTAL_DE_FIGURAS; i++) {
      const pintados = figuraPixels(i).flat().filter(Boolean).length
      expect(figuraRetangulos(i).reduce((s, r) => s + r.w, 0)).toBe(pintados)
    }
  })
})
