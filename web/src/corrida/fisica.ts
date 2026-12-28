// Física do carro: modelo "bicicleta" (um eixo dianteiro e um traseiro), com
// pneus que perdem aderência quando são exigidos demais.
// Convenção: `direcao` 0 aponta para +z; valores crescentes viram para a esquerda.

export interface Carro {
  x: number
  z: number
  direcao: number
  /** Velocidade para a frente (m/s). Negativa em marcha à ré. */
  u: number
  /** Velocidade lateral (m/s), positiva para a esquerda. */
  v: number
  /** Velocidade de giro (rad/s). */
  giro: number
  /** -1 é a ré; 1 a 6 são as marchas para a frente. */
  marcha: number
  rpm: number
  /** Tempo restante sem força, durante a troca de marcha (s). */
  troca: number
  /** Verdadeiro quando o pneu traseiro está derrapando. */
  derrapando: boolean
}

export interface Comandos {
  /** -1 (esquerda) a 1 (direita). */
  volante: number
  acelerador: number
  freio: number
  freioDeMao: boolean
}

const MASSA = 1280
const INERCIA = 1700
const EIXO_FRENTE = 1.2
const EIXO_TRAS = 1.4
const ENTRE_EIXOS = EIXO_FRENTE + EIXO_TRAS
const G = 9.81
const POTENCIA = 235_000 // W, cerca de 320 cv
export const ASFALTO = 1.15
export const GRAMA = 0.8
const RE_MAXIMA = 18 // m/s, cerca de 65 km/h
const RE_FORCA = 8500
const ARRASTO = 0.42
const ROLAGEM = 160
/** Velocidade máxima de cada marcha (m/s). */
const MARCHAS = [16, 26, 36, 45, 54, 62]
const RPM_MIN = 900
const RPM_MAX = 7500

export function novoCarro(x = 0, z = 0, direcao = 0): Carro {
  return { x, z, direcao, u: 0, v: 0, giro: 0, marcha: 1, rpm: RPM_MIN, troca: 0, derrapando: false }
}

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/**
 * Aderência extra nas curvas: pneu de corrida e aerofólio, que aperta o carro
 * no chão conforme a velocidade sobe. Na grama não existe.
 */
export function aderenciaNaCurva(aderencia: number, velocidade: number) {
  if (aderencia < ASFALTO) return aderencia
  return aderencia * (1.4 + 0.5 * Math.min(1, (velocidade / 50) ** 2))
}

/**
 * Quanto as rodas viram. Em velocidade, só o bastante para a curva que o pneu
 * aguenta, para o carro não derrapar com um toque no volante.
 */
export function anguloMaximo(velocidade: number) {
  const u = Math.max(Math.abs(velocidade), 1)
  return Math.min(0.55, (ENTRE_EIXOS * aderenciaNaCurva(ASFALTO, u) * G) / (u * u) + 0.012)
}

/** Força lateral do pneu (fração da aderência) para um ângulo de escorregamento. */
const pneu = (angulo: number) => -Math.sin(1.4 * Math.atan(9 * angulo))

function passo(c: Carro, k: Comandos, aderencia: number, dt: number) {
  const parado = Math.abs(c.u) < 1.5
  if (c.marcha > 0 && parado && k.freio > 0.1 && k.acelerador < 0.1) c.marcha = -1
  else if (c.marcha < 0 && k.acelerador > 0.1 && c.u > -0.6) c.marcha = 1

  const re = c.marcha < 0
  const motor = re ? k.freio : k.acelerador
  const freio = re ? k.acelerador : k.freio

  // Câmbio automático
  c.troca = Math.max(0, c.troca - dt)
  if (!re) {
    const topo = MARCHAS[c.marcha - 1]!
    if (c.u > topo * 0.94 && c.marcha < MARCHAS.length) {
      c.marcha++
      c.troca = 0.18
    } else if (c.marcha > 1 && c.u < MARCHAS[c.marcha - 2]! * 0.7) {
      c.marcha--
    }
  }
  const topo = re ? RE_MAXIMA : MARCHAS[c.marcha - 1]!
  c.rpm = limitar(RPM_MIN + (Math.abs(c.u) / topo) * (RPM_MAX - RPM_MIN), RPM_MIN, RPM_MAX)

  // Peso vai para a frente ao frear e para trás ao acelerar
  const peso = MASSA * G
  const transferencia = limitar((freio * 0.12 - motor * 0.03) * peso, -0.1 * peso, 0.15 * peso)
  const cargaFrente = (peso * EIXO_TRAS) / ENTRE_EIXOS + transferencia
  const cargaTras = peso - cargaFrente
  const maxFrente = aderencia * cargaFrente
  const maxTras = aderencia * cargaTras

  const forcaDaMarcha = re ? RE_FORCA : 14_000 - (c.marcha - 1) * 1700
  let tracao = 0
  if (motor > 0 && c.troca === 0 && Math.abs(c.u) < topo) {
    // Controle de tração: o motor não passa do que o pneu consegue empurrar
    tracao = Math.min(forcaDaMarcha, POTENCIA / Math.max(Math.abs(c.u), 8), maxTras * 1.25) * motor
    // Virando rápido, o motor alivia sozinho para o carro não abrir a curva
    tracao *= 1 - 0.75 * Math.abs(limitar(k.volante, -1, 1)) * limitar((Math.abs(c.u) - 14) / 12, 0, 1)
    if (re) tracao = -tracao
  }
  const sentido = c.u > 0.05 ? 1 : c.u < -0.05 ? -1 : 0
  let freioFrente = -sentido * freio * 9500
  let freioTras = -sentido * freio * 4500
  freioFrente = limitar(freioFrente, -maxFrente, maxFrente)
  if (k.freioDeMao) freioTras = -sentido * maxTras * 0.85
  freioTras = limitar(freioTras, -maxTras, maxTras)

  const delta = -limitar(k.volante, -1, 1) * anguloMaximo(c.u)
  const base = Math.max(Math.abs(c.u), 3)
  const escFrente = Math.atan2(c.v + EIXO_FRENTE * c.giro, base) - delta * (c.u < 0 ? -1 : 1)
  const escTras = Math.atan2(c.v - EIXO_TRAS * c.giro, base)
  // Círculo de aderência: o que o pneu gasta freando ou acelerando falta na curva
  // O controle de estabilidade guarda boa parte da aderência para a curva
  const sobra = (usado: number, max: number) => Math.sqrt(Math.max(0.85, 1 - (usado / max) ** 2))
  const extra = aderenciaNaCurva(aderencia, c.u) / aderencia
  const latFrente = extra * pneu(escFrente) * maxFrente * sobra(freioFrente, maxFrente)
  const latTras =
    extra * pneu(escTras) * maxTras * (k.freioDeMao ? 0.4 : 1.15 * sobra(tracao + freioTras, maxTras))
  c.derrapando = Math.abs(c.u) > 8 && Math.abs(escTras) > 0.14

  const resistencia = -sentido * (ROLAGEM + ARRASTO * c.u * c.u + (aderencia < ASFALTO ? 300 + 35 * Math.abs(c.u) : 0))
  const forcaX = tracao + freioFrente + freioTras + resistencia - latFrente * Math.sin(delta)
  const forcaY = latFrente * Math.cos(delta) + latTras
  const torque = EIXO_FRENTE * latFrente * Math.cos(delta) - EIXO_TRAS * latTras

  const uAntes = c.u
  c.u += (forcaX / MASSA + c.v * c.giro) * dt
  c.v += (forcaY / MASSA - uAntes * c.giro) * dt
  c.giro += (torque / INERCIA) * dt

  // Em baixa velocidade o pneu não escorrega: o carro segue para onde as rodas apontam
  const mistura = limitar((Math.abs(c.u) - 1.5) / 4, 0, 1)
  const giroSimples = (c.u * Math.tan(delta)) / ENTRE_EIXOS
  c.giro = c.giro * mistura + giroSimples * (1 - mistura)
  c.v *= mistura < 1 ? 0.85 + 0.15 * mistura : 1
  // Controle de estabilidade: fora do freio de mão, o carro segue o volante sem rodar
  if (!k.freioDeMao) {
    const limite = (aderenciaNaCurva(aderencia, c.u) * G) / Math.max(Math.abs(c.u), 1)
    c.giro += (limitar(giroSimples, -limite, limite) - c.giro) * Math.min(1, 6 * dt)
    c.v *= Math.exp(-4 * dt)
  }
  // Freio e atrito param o carro sem empurrá-lo para o outro lado
  if (motor === 0 && uAntes * c.u <= 0) c.u = 0
  if (motor === 0 && Math.abs(c.u) < 0.08) c.u = 0

  c.direcao += c.giro * dt
  const sen = Math.sin(c.direcao)
  const cos = Math.cos(c.direcao)
  c.x += (c.u * sen + c.v * cos) * dt
  c.z += (c.u * cos - c.v * sen) * dt
}

/** Avança a simulação em passos curtos, para o resultado não depender da taxa de quadros. */
export function simular(c: Carro, k: Comandos, aderencia: number, dt: number) {
  const n = Math.max(1, Math.ceil(dt / 0.005))
  for (let i = 0; i < n; i++) passo(c, k, aderencia, dt / n)
}
