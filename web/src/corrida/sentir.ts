// O que faz sentir o carro: suspensão que mergulha e balança, câmera que treme,
// e o quanto cada par de pneus arrasta no chão. Só desenho: a direção não muda.
import type { Carro, Comandos } from './fisica'
import { LARGURA } from './pista'

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export type Piso = 'asfalto' | 'zebra' | 'terra'
/** Onde o carro está rodando, pela distância até o meio da pista. */
/** `fora`: se ali não há asfalto; sem isso, vale só a largura da pista. */
export function pisoEm(lado: number, fora = Math.abs(lado) > LARGURA / 2 + 0.9): Piso {
  const d = Math.abs(lado)
  return fora ? 'terra' : Math.abs(d - LARGURA / 2) < 0.9 ? 'zebra' : 'asfalto'
}

/** Quanto os pneus da frente e de trás arrastam (0 a 1). */
export function arrasto(c: Carro, k: Comandos) {
  const rapido = Math.hypot(c.u, c.v)
  if (rapido < 1) return { frente: 0, tras: 0 }
  const deLado = rapido > 5 ? limitar((Math.abs(c.v) - 1.6) / 4, 0, 1) : 0
  const re = c.marcha < 0
  // Largada: as rodas de trás patinam até o carro embalar
  const patina = !re && c.marcha === 1 && c.troca === 0 && c.u < 9 && k.acelerador > 0.8 ? 0.6 * (1 - c.u / 9) : 0
  const travada = k.freioDeMao && rapido > 5 ? 1 : 0
  const freando = !re && k.freio > 0.8 && c.u > 18 ? 0.3 : 0
  return {
    frente: Math.max(freando, deLado * 0.6),
    tras: Math.max(patina, travada, deLado, c.derrapando ? 0.5 : 0, freando * 0.6),
  }
}

/** Uma mola com amortecedor. Devolve a posição nova. */
interface Mola { onde: number; ritmo: number }
function puxar(m: Mola, alvo: number, dureza: number, freio: number, dt: number) {
  m.ritmo += ((alvo - m.onde) * dureza * dureza - m.ritmo * 2 * freio * dureza) * dt
  m.onde += m.ritmo * dt
}

/** Lugar de cada roda no carro, em metros: frente esquerda, frente direita, trás esquerda, trás direita. */
const CANTOS = [[0.82, 1.3], [-0.82, 1.3], [0.82, -1.34], [-0.82, -1.34]] as const
/** O chão nunca é liso: asfalto quase não mexe, zebra bate, terra balança. Altura (m) e ritmo das ondas. */
const CHAO: Record<Piso, readonly [number, number]> = { asfalto: [0.0025, 0.55], zebra: [0.012, 1.05], terra: [0.024, 0.34] }

/**
 * Suspensão de um carro: uma mola com amortecedor em cada roda. O peso aperta
 * as molas de fora na curva e as da frente na freada, e cada roda sobe e desce
 * com o chão embaixo dela. A carroceria é o plano apoiado nas quatro.
 */
export function criarSuspensao() {
  const molas = CANTOS.map((): Mola => ({ onde: 0, ritmo: 0 }))
  let uAntes = 0
  let forca = 0
  let anda = 0
  return {
    /** Inclinação para a frente e para o lado, em radianos, e altura, em metros. */
    bico: 0,
    lado: 0,
    altura: 0,
    /** Quanto o chão levanta cada roda, em metros. */
    rodas: [0, 0, 0, 0],
    /** Aceleração para a frente, suavizada, em m/s². */
    empuxo: 0,
    /** `piso`: um só para o carro todo ou um para cada roda. */
    avancar(c: Carro, piso: Piso | readonly Piso[], impacto: number, dt: number) {
      if (dt <= 0) return
      const salto = (c.u - uAntes) / dt
      uAntes = c.u
      // Um salto grande demais é o carro voltando para a largada ou uma batida
      forca += (limitar(salto, -14, 9) - forca) * Math.min(1, dt * 12)
      anda += c.u * dt
      const correndo = Math.min(1, Math.abs(c.u) / 25)
      CANTOS.forEach(([x, z], i) => {
        const [alto, curto] = CHAO[typeof piso === 'string' ? piso : piso[i]!]
        // A roda de trás passa pelo mesmo calombo um instante depois da roda da frente
        const onde = (anda + z) * curto
        const fase = x > 0 ? 0 : 1.7
        this.rodas[i] = correndo * alto * (Math.sin(onde * 2.1 + fase) + 0.6 * Math.sin(onde * 3.7 + fase * 2.3))
      })
      if (impacto > 0.8) {
        const tranco = Math.min(1, impacto / 9)
        const para = Math.sin(anda) > 0 ? 1 : -1
        molas.forEach((m, i) => (m.ritmo += tranco * (0.35 - 0.35 * CANTOS[i]![1] + 0.4 * para * CANTOS[i]![0])))
      }
      const mergulho = limitar(-forca * 0.0027, -0.018, 0.036)
      const tomba = limitar(c.u * c.giro * 0.0045, -0.075, 0.075)
      const passos = Math.max(1, Math.ceil(dt / 0.008))
      for (let p = 0; p < passos; p++)
        molas.forEach((m, i) => {
          const [x, z] = CANTOS[i]!
          puxar(m, tomba * x - mergulho * z + this.rodas[i]!, z > 0 ? 12 : 13, 0.38, dt / passos)
          // Fim de curso: a mola não estica nem fecha para sempre
          if (Math.abs(m.onde) > 0.12) [m.onde, m.ritmo] = [Math.sign(m.onde) * 0.12, 0]
        })
      const [a, b, d, e] = molas.map((m) => m.onde) as [number, number, number, number]
      this.bico = limitar((d + e - a - b) / 2 / (CANTOS[0][1] - CANTOS[2][1]), -0.035, 0.05)
      this.lado = limitar((a + d - b - e) / 2 / (2 * CANTOS[0][0]), -0.1, 0.1)
      this.altura = limitar((a + b + d + e) / 4, -0.045, 0.05)
      this.empuxo = forca
    },
  }
}

/** Tremor da câmera: cresce com a velocidade, com o piso e, por um instante, com a pancada. */
export function criarTremor() {
  let relogio = 0
  let pancada = 0
  // Somas de ondas de ritmos diferentes parecem acaso, mas sem saltos
  const onda = (f: number) => (Math.sin(relogio * 47 + f) + Math.sin(relogio * 71 + f * 1.7) + Math.sin(relogio * 29 + f * 2.9)) / 3
  return {
    x: 0,
    y: 0,
    gira: 0,
    avancar(u: number, piso: Piso, impacto: number, dt: number) {
      relogio += dt
      const v = Math.min(1, Math.abs(u) / 60)
      pancada = Math.max(pancada * Math.exp(-7 * dt), impacto > 0.8 ? Math.min(1, impacto / 9) : 0)
      const alto = 0.0011 * v ** 2 + { asfalto: 0, zebra: 0.0035, terra: 0.005 }[piso] * Math.min(1, v * 2.5) + 0.016 * pancada
      this.x = onda(0) * alto
      this.y = onda(2) * alto
      this.gira = onda(4) * alto * 0.7
    },
  }
}

/** Calor dos discos de freio (0 a 1), na frente e atrás: vermelho depois de uma freada forte. */
export function criarDiscos() {
  return {
    frente: 0,
    tras: 0,
    avancar(c: Carro, k: Comandos, dt: number) {
      const rapido = Math.abs(c.u)
      const freando = c.marcha > 0 ? k.freio : 0
      // Esquenta com a velocidade que o freio segura e esfria com o vento
      const esfria = Math.exp(-dt * (0.42 + rapido * 0.006))
      const ganho = freando * Math.min(1, rapido / 45) ** 1.5 * dt
      this.frente = Math.min(1, (this.frente + ganho * 1.5) * esfria)
      this.tras = Math.min(1, (this.tras + ganho * 0.8) * esfria)
    },
  }
}
