import { expect, it } from 'vitest'
import { criarCronometro } from './cronometro'

const andar = (k: ReturnType<typeof criarCronometro>, de: number, ate: number, v: number) => {
  const passo = Math.sign(ate - de) * v * 0.1
  for (let s = de; passo > 0 ? s < ate : s > ate; s += passo) k.avancar(((s % 1000) + 1000) % 1000, true, 0.1)
}

it('conta as voltas e guarda a última e a melhor', () => {
  const k = criarCronometro(1000, 20)
  k.avancar(12, false, 5)
  expect(k.estado.tempo).toBe(0)
  andar(k, 12, 1021, 20)
  expect(k.estado).toMatchObject({ volta: 2 })
  expect(k.estado.ultima).toBeCloseTo(50.5, 0)
  andar(k, 1021, 2030, 40)
  expect(k.estado.volta).toBe(3)
  expect(k.estado.melhor).toBeCloseTo(25, 0)
  k.recomecar()
  expect(k.estado).toMatchObject({ volta: 1, tempo: 0 })
  expect(k.estado.melhor).toBeCloseTo(25, 0)
})

it('não conta a volta de quem dá ré e cruza a largada de novo', () => {
  const k = criarCronometro(1000, 20)
  andar(k, 12, 60, 20)
  andar(k, 60, -40, 20)
  andar(k, -40, 60, 20)
  expect(k.estado.volta).toBe(1)
})
