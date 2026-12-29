import { describe, expect, it } from 'vitest'
import { girosGravados, gravar, MOTORES } from './motores'

/** Força do som em uma frequência. */
function medir(x: Float32Array, hz: number, taxa: number) {
  let [a, b] = [0, 0]
  x.forEach((v, i) => {
    a += v * Math.cos((2 * Math.PI * hz * i) / taxa)
    b += v * Math.sin((2 * Math.PI * hz * i) / taxa)
  })
  return Math.hypot(a, b) / x.length
}

describe('motores', () => {
  it('todos os giros gravam sem estourar, e a emenda não estala', () => {
    for (const m of Object.values(MOTORES))
      for (const rpm of girosGravados(m))
        for (const forca of [0, 1]) {
          const x = gravar(m, rpm, 22050, forca)
          expect(x.every((v) => Math.abs(v) <= 1)).toBe(true)
          let salto = 0
          for (let i = 1; i < x.length; i++) salto = Math.max(salto, Math.abs(x[i]! - x[i - 1]!))
          expect(Math.abs(x[0]! - x[x.length - 1]!)).toBeLessThanOrEqual(salto * 1.05)
        }
  })
  it('cada motor tem o tom das suas explosões', () => {
    const forte = (m: (typeof MOTORES)['gt'], ordem: number) => medir(gravar(m, 3000, 22050, 1), (3000 / 120) * ordem, 22050)
    // Quatro cilindros: só múltiplos de quatro. O V8 borbulha nas ordens baixas
    expect(forte(MOTORES.hatch, 4)).toBeGreaterThan(forte(MOTORES.hatch, 2) * 3)
    expect(forte(MOTORES.gt, 2) + forte(MOTORES.gt, 3) + forte(MOTORES.gt, 1)).toBeGreaterThan(forte(MOTORES.gt, 8) * 0.3)
  })
})
