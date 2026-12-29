// Temperatura dos pneus, um por roda. Frio segura menos, na faixa boa segura
// tudo e quente demais escorrega. O pneu de fora da curva carrega mais peso e
// por isso esquenta mais.

/** Ordem das rodas: frente esquerda, frente direita, trás esquerda, trás direita. */
export type Quatro = [number, number, number, number]

/** Pneu recém-colocado, ainda frio, em °C. */
export const FRIO = 45
/** Temperatura de quem já vem rodando. */
export const PRONTO = 85
/** Faixa em que o pneu segura tudo. O de chuva trabalha mais frio. */
export const FAIXA = { seco: [72, 108], chuva: [42, 78] } as const
/** Perda máxima de aderência, frio e quente. Pequena de propósito: muda a volta, não derruba ninguém. */
const PERDA_FRIO = 0.07
const PERDA_QUENTE = 0.1

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/** Quanto segura um pneu a tantos graus (1 é tudo). */
export function garraNoCalor(graus: number, chuva = false) {
  const [de, ate] = chuva ? FAIXA.chuva : FAIXA.seco
  if (graus < de) return 1 - PERDA_FRIO * limitar((de - graus) / 35, 0, 1)
  return 1 - PERDA_QUENTE * limitar((graus - ate) / 35, 0, 1)
}

/** Parte do peso no lado esquerdo do carro, conforme a força da curva (m/s², positiva virando à esquerda). */
export const pesoNaEsquerda = (deLado: number) => 0.5 - limitar(deLado * 0.026, -0.4, 0.4)

/** Aderência de um eixo: a roda que carrega mais peso manda mais. */
export const garraDoEixo = (esquerda: number, direita: number, parte: number, chuva: boolean) =>
  garraNoCalor(esquerda, chuva) * parte + garraNoCalor(direita, chuva) * (1 - parte)

export interface Esforco {
  /** Velocidade, em m/s. */
  rapido: number
  /** Força da curva, em m/s². */
  deLado: number
  /** Quanto freia ou empurra cada eixo, de 0 a 1. */
  frente: number
  tras: number
  /** Quanto cada eixo arrasta no chão, de 0 a 1. */
  arrastaFrente: number
  arrastaTras: number
  molhado: boolean
}

/** Esquenta e esfria os quatro pneus. */
export function esquentar(calor: Quatro, e: Esforco, dt: number) {
  const parte = pesoNaEsquerda(e.deLado)
  const curva = Math.min(1.6, Math.abs(e.deLado) / 12)
  // Perto do ambiente esfria devagar; o vento e a água levam mais calor
  const [ar, leva] = e.molhado ? [20, 1.5] : [30, 1]
  const esfria = (0.008 + 0.00042 * e.rapido) * leva
  for (let i = 0; i < 4; i++) {
    // Parte do calor passa de um lado ao outro pelo próprio pneu, por isso a diferença é menor que a do peso
    const peso = 1 + 0.65 * (2 * (i % 2 ? 1 - parte : parte) - 1)
    const [forca, arrasta] = i < 2 ? [e.frente, e.arrastaFrente] : [e.tras, e.arrastaTras]
    const ganho = e.rapido * (0.024 + (i < 2 ? 0.044 : 0.036) * curva * peso + (i < 2 ? 0.04 : 0.016) * forca * peso) + 9 * arrasta * peso
    // Borracha mole gruda menos e esquenta mais devagar
    const mole = 1 - 0.7 * limitar((calor[i]! - (e.molhado ? 75 : 100)) / 40, 0, 1)
    calor[i] = limitar(calor[i]! + (ganho * mole - (calor[i]! - ar) * esfria) * dt, 20, 160)
  }
}

export type Estado = 'frio' | 'bom' | 'quente' | 'demais'
export function estadoDoPneu(graus: number, chuva = false): Estado {
  const [de, ate] = chuva ? FAIXA.chuva : FAIXA.seco
  return graus < de ? 'frio' : graus <= ate ? 'bom' : graus < ate + 18 ? 'quente' : 'demais'
}
export const COR_DO_PNEU: Record<Estado, string> = { frio: '#60a5fa', bom: '#4ade80', quente: '#fbbf24', demais: '#f43f5e' }
