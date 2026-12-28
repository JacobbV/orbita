// Pista de teste: um oval (duas retas e duas curvas). Coordenadas no chão: x e z, em metros.
export const RETA = 320
export const RAIO = 55
export const LARGURA = 14
/** Distância do centro da pista até a mureta. */
export const MURETA = 20
export const VOLTA = 2 * RETA + 2 * Math.PI * RAIO

export interface Ponto {
  x: number
  z: number
}

/** Ponto do eixo da pista a `s` metros da largada, deslocado `lado` metros para fora. */
export function pontoNaPista(s: number, lado = 0): Ponto & { direcao: number } {
  const d = ((s % VOLTA) + VOLTA) % VOLTA
  const curva = Math.PI * RAIO
  const r = RAIO + lado
  if (d < RETA) return { x: -lado, z: d, direcao: 0 }
  if (d < RETA + curva) {
    const a = (d - RETA) / RAIO
    return { x: RAIO - r * Math.cos(a), z: RETA + r * Math.sin(a), direcao: a }
  }
  if (d < 2 * RETA + curva) return { x: 2 * RAIO + lado, z: RETA - (d - RETA - curva), direcao: Math.PI }
  const a = (d - 2 * RETA - curva) / RAIO
  return { x: RAIO + r * Math.cos(a), z: -r * Math.sin(a), direcao: Math.PI + a }
}

/**
 * Onde um ponto do chão está em relação à pista: `s` é a distância percorrida
 * na volta e `lado` o afastamento do eixo (positivo para fora do oval).
 */
export function localizar({ x, z }: Ponto): { s: number; lado: number } {
  const curva = Math.PI * RAIO
  const dx = x - RAIO
  if (z > RETA) {
    const a = Math.atan2(z - RETA, -dx)
    return { s: RETA + a * RAIO, lado: Math.hypot(dx, z - RETA) - RAIO }
  }
  if (z < 0) {
    const a = Math.atan2(-z, dx)
    return { s: 2 * RETA + curva + a * RAIO, lado: Math.hypot(dx, z) - RAIO }
  }
  if (dx <= 0) return { s: z, lado: -x }
  return { s: RETA + curva + (RETA - z), lado: x - 2 * RAIO }
}

/** Mureta: segura o carro, tira velocidade e o alinha com a pista, para ele não ficar preso. */
export function encostarNaMureta(
  c: Ponto & { direcao: number; u: number; v: number; giro: number },
  dt: number,
) {
  const onde = localizar(c)
  if (Math.abs(onde.lado) <= MURETA) return onde
  const p = pontoNaPista(onde.s, Math.sign(onde.lado) * MURETA)
  c.x = p.x
  c.z = p.z
  c.v = 0
  c.giro = 0
  const rumo = Math.cos(c.direcao - p.direcao) >= 0 ? p.direcao : p.direcao + Math.PI
  const desvio = Math.atan2(Math.sin(rumo - c.direcao), Math.cos(rumo - c.direcao))
  // Quanto mais de frente a batida, mais velocidade se perde
  c.u *= Math.exp(-dt * (0.3 + 8 * Math.abs(Math.sin(desvio))))
  c.direcao += desvio * (1 - Math.exp(-10 * dt))
  return onde
}
