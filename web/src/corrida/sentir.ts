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

/** Suspensão de um carro, vista na carroceria. */
export function criarSuspensao() {
  const bico: Mola = { onde: 0, ritmo: 0 }
  const lado: Mola = { onde: 0, ritmo: 0 }
  const altura: Mola = { onde: 0, ritmo: 0 }
  let uAntes = 0
  let forca = 0
  let anda = 0
  return {
    /** Inclinação para a frente e para o lado, em radianos, e altura, em metros. */
    bico: 0,
    lado: 0,
    altura: 0,
    /** Aceleração para a frente, suavizada, em m/s². */
    empuxo: 0,
    avancar(c: Carro, piso: Piso, impacto: number, dt: number) {
      if (dt <= 0) return
      const salto = (c.u - uAntes) / dt
      uAntes = c.u
      // Um salto grande demais é o carro voltando para a largada ou uma batida
      forca += (limitar(salto, -14, 9) - forca) * Math.min(1, dt * 12)
      anda += Math.abs(c.u) * dt
      const correndo = Math.min(1, Math.abs(c.u) / 25)
      // O chão nunca é liso: asfalto quase não mexe, zebra bate, terra balança
      const [alto, curto] = { asfalto: [0.0025, 0.55], zebra: [0.011, 1.05], terra: [0.024, 0.34] }[piso] as [number, number]
      const chao = (fase: number) => correndo * alto * (Math.sin(anda * curto * 2.1 + fase) + 0.6 * Math.sin(anda * curto * 3.7 + fase * 2.3))
      if (impacto > 0.8) {
        const tranco = Math.min(1, impacto / 9)
        bico.ritmo += tranco * 0.35
        altura.ritmo += tranco * 0.35
        lado.ritmo += tranco * 0.4 * (Math.sin(anda) > 0 ? 1 : -1)
      }
      const passos = Math.max(1, Math.ceil(dt / 0.008))
      for (let i = 0; i < passos; i++) {
        const t = dt / passos
        puxar(bico, limitar(-forca * 0.0027, -0.018, 0.036) + chao(0) * 0.6, 12, 0.38, t)
        puxar(lado, limitar(c.u * c.giro * 0.0045, -0.075, 0.075) + chao(1.7), 11, 0.4, t)
        puxar(altura, chao(3.1), 15, 0.35, t)
      }
      this.bico = limitar(bico.onde, -0.035, 0.05)
      this.lado = limitar(lado.onde, -0.1, 0.1)
      this.altura = limitar(altura.onde, -0.045, 0.05)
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
