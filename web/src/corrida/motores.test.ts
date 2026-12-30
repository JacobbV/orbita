import { describe, expect, it } from 'vitest'
import { alinhar, GRAVADOS } from './gravados'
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

describe('gravações', () => {
  it('trechos de giros diferentes ficam com as explosões no mesmo instante', () => {
    const onda = (n: number, ciclos: number, fase: number) =>
      Float32Array.from({ length: n }, (_, i) => Math.max(0, Math.cos(2 * Math.PI * ((i * ciclos) / n - fase))) ** 8)
    const [a, b] = alinhar([{ dados: onda(12000, 10, 0.1), ciclos: 10 }, { dados: onda(9000, 15, 0.7), ciclos: 15 }])
    // Compara um ciclo de cada um, ponto a ponto
    for (let i = 0; i < 100; i++) expect(Math.abs(a![i * 12]! - b![i * 6]!)).toBeLessThan(0.15)
  })
  it('todo carro tem gravação em ponto morto e em vários giros crescentes', () => {
    for (const { trechos, giro } of Object.values(GRAVADOS)) {
      const giros = trechos.trechos.filter((t) => t.tipo !== 'vazio').map((t) => (t.ciclos * 120 * trechos.taxa) / t.n)
      expect(trechos.trechos[0]!.tipo).toBe('parado')
      expect(giros.length).toBeGreaterThanOrEqual(5)
      expect(giros.every((g, i) => i === 0 || g > giros[i - 1]!)).toBe(true)
      expect(giro[1]).toBeLessThan(giros.at(-1)! * 1.35)
    }
  })
})
