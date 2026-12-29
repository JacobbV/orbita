// Relevo: ondulações leves na pista e morros em volta.
import { MURETA, type Pista, type Ponto } from './pista'

/** Números "sorteados" sempre iguais, para o cenário não mudar a cada visita. */
export function sorteio(semente: number) {
  let s = semente
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

const suave = (a: number, b: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Ondulação larga, por onde a pista sobe e desce. */
const ondas = (x: number, z: number) =>
  5 * Math.sin(x * 0.0085 + 1.1) * Math.cos(z * 0.0075) + 2.5 * Math.sin((x + z) * 0.011)

const morros = (x: number, z: number) =>
  0.5 +
  0.28 * Math.sin(x * 0.0071 + 2) * Math.cos(z * 0.0063 + 0.7) +
  0.15 * Math.sin(x * 0.019 + z * 0.013) +
  0.07 * Math.cos(x * 0.041 - z * 0.037)

/** Fundo do mar e linha da água, em metros. */
const FUNDO = -9
export const AGUA = -2.6

export function criarRelevo(pista: Pista, tamanho: { ondas: number; morros: number; mar?: number } = { ondas: 1, morros: 95 }) {
  const eixo: Ponto[] = []
  for (let s = 0; s < pista.volta; s += 10) eixo.push(pista.ponto(s))

  /** Distância até o eixo da pista (aproximada, boa para o cenário). */
  function distancia(x: number, z: number) {
    let menor = Infinity
    for (const p of eixo) menor = Math.min(menor, (p.x - x) ** 2 + (p.z - z) ** 2)
    return Math.sqrt(menor)
  }
  /** Altura do chão onde o carro anda (até a mureta). */
  const alturaDaPista = (x: number, z: number) => ondas(x, z) * tamanho.ondas + (tamanho.mar === undefined ? 0 : 5)
  /** Altura do chão em qualquer lugar. */
  const altura = (x: number, z: number, d = distancia(x, z)) => {
    // Do lado do mar não há morros: a areia desce até o fundo
    const praia = tamanho.mar === undefined ? 0 : suave(MURETA + 1, MURETA + 48, d) * suave(tamanho.mar + 25, tamanho.mar - 60, x)
    const terra = alturaDaPista(x, z) + suave(MURETA + 12, 420, d) * tamanho.morros * morros(x, z)
    return terra * (1 - praia) + FUNDO * praia
  }
  return { distancia, altura, alturaDaPista }
}

export type Relevo = ReturnType<typeof criarRelevo>
