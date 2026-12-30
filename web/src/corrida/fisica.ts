// Física do carro: modelo "bicicleta" (um eixo dianteiro e um traseiro), com
// pneus que perdem aderência quando são exigidos demais.
// Convenção: `direcao` 0 aponta para +z; valores crescentes viram para a esquerda.

import type { Chuva } from './clima'
import { esquentar, garraDoEixo, pesoNaEsquerda, PRONTO, type Quatro } from './pneu'

/** O que muda de um carro para outro. */
export interface Jeito {
  /** Peso, em kg. */
  massa: number
  /** Força do motor, em W. */
  potencia: number
  /** Velocidade máxima de cada marcha (m/s). */
  marchas: readonly number[]
  /** Quanto segura na curva e quanto freia (1 é o Perseu). */
  curva: number
  freio: number
  /** Freio da oficina: quanto a freada passa do limite normal do pneu. Sem oficina, 1. */
  mordida?: number
  /** Quanto a traseira escapa fácil no freio de mão e na chuva. */
  escapa: number
  /** Quanto gasta de pneu. */
  gasto: number
}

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
  /** Traseira solta (0 a 1): sobe no freio de mão ou numa batida, e o carro só firma quando para de escorregar. */
  solto: number
  /** Quanto os pneus já gastaram (0 a 1). Escorregar gasta muito mais que rodar. */
  desgaste: number
  /** Temperatura de cada pneu, em °C: frente esquerda, frente direita, trás esquerda, trás direita. */
  calor: Quatro
  /** Quanto chove na pista. O pneu de chuva trabalha mais frio. */
  chuva: Chuva
  /** Água embaixo dos pneus (0 a 1). */
  agua: number
  /** Aquaplanagem (0 a 1): o pneu sobe na água, e volante e freio quase não respondem. */
  boia: number
  /** Freio fundo no molhado (0 a 1): a roda da frente vai travando. */
  trava: number
  /** Ar mais fino atrás de outro carro (0 a 1): segura menos e deixa embalar. */
  vacuo: number
  /** Marcha na mão: o carro só troca quando mandam. */
  manual: boolean
  /** Empurrão que sobra de uma troca na hora certa (s). */
  embalo: number
  jeito: Jeito
}

export interface Comandos {
  /** -1 (esquerda) a 1 (direita). */
  volante: number
  acelerador: number
  freio: number
  freioDeMao: boolean
}

const MASSA = 1280
/** Resistência a girar, para cada quilo de carro. */
export const INERCIA = 1700 / MASSA
const EIXO_FRENTE = 1.2
const EIXO_TRAS = 1.4
const ENTRE_EIXOS = EIXO_FRENTE + EIXO_TRAS
const G = 9.81
export const ASFALTO = 1.15
/** Asfalto na chuva média. */
export const MOLHADO = 1
export const GRAMA = 0.8
/** Daqui para baixo não é mais asfalto. */
const FOFO = 0.86
/** Pelo clima: a partir de que velocidade o pneu sobe na água (m/s)... */
const BOIA_DESDE = [99, 50, 40, 31] as const
/** ...quanto o freio segura, quão rápido a roda trava por segundo e quanto a trava atrapalha... */
const FREIO = [1, 0.9, 0.81, 0.69] as const
const TRAVA = [0, 0.5, 0.75, 1.6] as const
const PRESA = [0, 0.3, 0.55, 1] as const
/** ...e até quanto o pé fundo na curva solta a traseira. */
const TRASEIRA = [0, 0.08, 0.17, 0.34] as const
const RE_MAXIMA = 18 // m/s, cerca de 65 km/h
const RE_FORCA = 8500
const ARRASTO = 0.42
const ROLAGEM = 160
export const JEITOS = {
  /** Equilibrado: é a direção aprovada, a medida dos outros. 320 cv. */
  esportivo: { massa: MASSA, potencia: 235_000, marchas: [16, 26, 36, 45, 54, 62], curva: 1, freio: 1, escapa: 1, gasto: 1 },
  /** Pesado e forte: voa na reta, mas pede freio mais cedo e solta a traseira. 420 cv. */
  gt: { massa: 1540, potencia: 309_000, marchas: [17, 28, 39, 49, 58, 66], curva: 0.97, freio: 0.93, escapa: 1.35, gasto: 1.25 },
  /** Leve e ágil: perde na reta e ganha na curva e na freada. 255 cv. */
  hatch: { massa: 1080, potencia: 188_000, marchas: [15, 24, 33, 42, 50, 57.5], curva: 1.045, freio: 1.07, escapa: 0.7, gasto: 0.8 },
  /** Alto e pesado: força de sobra na saída, menos curva e freada mais longa. 410 cv. */
  suv: { massa: 1750, potencia: 302_000, marchas: [16, 27, 37, 46, 54, 61], curva: 0.965, freio: 0.93, escapa: 0.8, gasto: 1.2 },
  /** Entre o esportivo e o GT, e o que melhor cuida do pneu. 375 cv. */
  seda: { massa: 1480, potencia: 276_000, marchas: [16.5, 27, 38, 47.5, 56, 64], curva: 0.985, freio: 0.98, escapa: 1.1, gasto: 0.75 },
  /** Carro só de pista, de outra classe: corre contra iguais. 545 cv. */
  prototipo: { massa: 1030, potencia: 400_000, marchas: [19, 31, 43, 53, 62, 71], curva: 1.1, freio: 1.12, escapa: 0.9, gasto: 1.2 },
} satisfies Record<string, Jeito>
/** Pneu arrastando de lado segura bem menos que pneu rodando. */
const ARRASTANDO = { frente: 0.95, tras: 0.75 }
export const RPM_MIN = 900
export const RPM_MAX = 7500

export function novoCarro(x = 0, z = 0, direcao = 0, jeito: Jeito = JEITOS.esportivo): Carro {
  return { x, z, direcao, u: 0, v: 0, giro: 0, marcha: 1, rpm: RPM_MIN, troca: 0, derrapando: false, solto: 0, desgaste: 0, calor: [PRONTO, PRONTO, PRONTO, PRONTO], chuva: 0, agua: 0, boia: 0, trava: 0, vacuo: 0, manual: false, embalo: 0, jeito }
}

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/**
 * Aderência extra nas curvas: pneu de corrida e aerofólio, que aperta o carro
 * no chão conforme a velocidade sobe. Na grama e logo depois de uma batida não existe.
 */
export function aderenciaNaCurva(aderencia: number, velocidade: number) {
  if (aderencia < FOFO) return aderencia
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

/** Faixa do giro (0 a 1) em que passar a marcha é perfeito. Marcha curta sobe rápido, por isso a faixa dela é maior. */
export function zonaDaTroca(c: Carro): [number, number] {
  const topo = c.jeito.marchas[Math.max(c.marcha, 1) - 1]!
  return [1 - Math.max(0.1, 3.2 / topo), 0.995]
}

export type Troca = 'perfeita' | 'cedo' | 'tarde' | 'desceu' | 'giro alto' | null
/** Troca na mão: 1 sobe, -1 desce. Na hora certa a força quase não some e ainda sobra um empurrão. */
export function trocarMarcha(c: Carro, sentido: 1 | -1): Troca {
  const { marchas } = c.jeito
  if (!c.manual || c.marcha < 0 || c.troca > 0) return null
  if (sentido < 0) {
    if (c.marcha === 1) return null
    // Reduzir rápido demais estouraria o motor: a caixa não deixa
    if (c.u > marchas[c.marcha - 2]!) return 'giro alto'
    c.marcha--
    c.troca = 0.08
    return 'desceu'
  }
  if (c.marcha === marchas.length) return null
  const giro = c.u / marchas[c.marcha - 1]!
  const [de, ate] = zonaDaTroca(c)
  c.marcha++
  const como = giro < de ? 'cedo' : giro < ate ? 'perfeita' : 'tarde'
  c.troca = como === 'perfeita' ? 0.08 : 0.24
  c.embalo = como === 'perfeita' ? 0.5 : 0
  return como
}

/** Pneu no fim perde até 14% da aderência. O volante alivia junto: o carro vira menos, mas não escapa. */
export const pneuGasto = (c: Carro) => 1 - 0.14 * c.desgaste

/** Aderência de cada eixo pela temperatura. Na curva, conta mais o pneu de fora. */
export function pneuNoCalor(c: Carro) {
  const parte = pesoNaEsquerda(c.u * c.giro)
  const [a, b, d, e] = c.calor
  return { frente: garraDoEixo(a, b, parte, c.chuva > 0), tras: garraDoEixo(d, e, parte, c.chuva > 0) }
}
/** Quanto sobra de aderência com o gasto e a temperatura juntos. */
export function pneuAgora(c: Carro) {
  const { frente, tras } = pneuNoCalor(c)
  return pneuGasto(c) * Math.min(frente, tras)
}

/** Força lateral do pneu (fração da aderência) para um ângulo de escorregamento. */
const pneu = (angulo: number) => -Math.sin(1.4 * Math.atan(9 * angulo))

function passo(c: Carro, k: Comandos, aderencia: number, dt: number) {
  const { massa, potencia, marchas, curva, escapa } = c.jeito
  const molhado = c.chuva > 0 && aderencia > FOFO
  // Com velocidade, a derrapagem continua sozinha depois que o freio de mão é solto
  const veloz = Math.hypot(c.u, c.v) > 5
  if (k.freioDeMao && veloz) c.solto = Math.min(1, c.solto + 2 * escapa * dt)
  // Na chuva, pisar fundo ou travar a roda com o volante virado solta a traseira
  else if (molhado && c.marcha > 0 && c.u > 7 && (k.acelerador > 0.85 || c.trava > 0.8) && Math.abs(k.volante) > 0.5 && c.solto < (TRASEIRA[c.chuva] + 0.12 * c.boia) * escapa)
    c.solto += (0.3 + 0.12 * c.chuva) * escapa * dt
  else c.solto = Math.max(0, c.solto - (veloz && (Math.abs(c.v) > 2 || Math.abs(c.giro) > 1.2) ? 0.35 : 3) * dt)
  // Ainda está escorregando: a eletrônica só volta a segurar o carro no fim
  const solta = Math.min(1, c.solto * 2.5)

  const parado = Math.abs(c.u) < 1.5
  if (c.marcha > 0 && parado && k.freio > 0.1 && k.acelerador < 0.1) c.marcha = -1
  else if (c.marcha < 0 && k.acelerador > 0.1 && c.u > -0.6) c.marcha = 1

  const re = c.marcha < 0
  const motor = re ? k.freio : k.acelerador
  const freio = re ? k.acelerador : k.freio

  // Aquaplanagem: precisa de água embaixo e de velocidade. Tirar o pé devolve o chão aos pneus
  const sobe = molhado ? c.agua * limitar((Math.abs(c.u) - BOIA_DESDE[c.chuva]) / 13, 0, 1) : 0
  c.boia += (sobe - c.boia) * Math.min(1, (sobe > c.boia ? 7 : 4) * dt)
  c.trava = molhado && freio > 0.85 && Math.abs(c.u) > 9 ? Math.min(1, c.trava + TRAVA[c.chuva] * dt) : Math.max(0, c.trava - 4 * dt)
  const presa = PRESA[c.chuva] * limitar((c.trava - 0.35) / 0.65, 0, 1)

  // Câmbio automático
  c.troca = Math.max(0, c.troca - dt)
  c.embalo = Math.max(0, c.embalo - dt)
  if (c.manual) {
    // Parou: volta para a primeira, para sair de novo
    if (!re && parado) c.marcha = 1
  } else if (!re) {
    const topo = marchas[c.marcha - 1]!
    if (c.u > topo * 0.94 && c.marcha < marchas.length) {
      c.marcha++
      c.troca = 0.18
    } else if (c.marcha > 1 && c.u < marchas[c.marcha - 2]! * 0.7) {
      c.marcha--
    }
  }
  const topo = re ? RE_MAXIMA : marchas[c.marcha - 1]!
  c.rpm = limitar(RPM_MIN + (Math.abs(c.u) / topo) * (RPM_MAX - RPM_MIN), RPM_MIN, RPM_MAX)

  // Peso vai para a frente ao frear e para trás ao acelerar
  const peso = massa * G
  const transferencia = limitar((freio * 0.12 - motor * 0.03) * peso, -0.1 * peso, 0.15 * peso)
  const cargaFrente = (peso * EIXO_TRAS) / ENTRE_EIXOS + transferencia
  const cargaTras = peso - cargaFrente
  const calor = pneuNoCalor(c)
  // O volante alivia pelo eixo mais fraco: o carro vira menos, mas não escapa
  const gasto = pneuGasto(c) * Math.min(calor.frente, calor.tras)
  const maxFrente = aderencia * cargaFrente * pneuGasto(c) * calor.frente * (1 - 0.55 * c.boia)
  const maxTras = aderencia * cargaTras * pneuGasto(c) * calor.tras * (1 - 0.42 * c.boia)

  const forcaDaMarcha = re ? RE_FORCA : (14_000 - (c.marcha - 1) * 1700) * (massa / MASSA)
  let tracao = 0
  if (motor > 0 && c.troca === 0 && Math.abs(c.u) < topo + (c.marcha === marchas.length ? 4 * c.vacuo : 0)) {
    // Controle de tração: o motor não passa do que o pneu consegue empurrar
    tracao = Math.min(forcaDaMarcha, potencia / Math.max(Math.abs(c.u), 8), maxTras * 1.25) * motor
    // Virando rápido, o motor alivia sozinho para o carro não abrir a curva
    tracao *= 1 - 0.75 * Math.abs(limitar(k.volante, -1, 1)) * limitar((Math.abs(c.u) - 14) / 12, 0, 1)
    // No vácuo sobra motor
    tracao *= 1 + 0.12 * c.vacuo
    // Marcha alta em giro baixo deixa o motor fraco
    if (c.manual && !re) tracao *= limitar(((2 * Math.abs(c.u)) / topo) ** 1.5, c.marcha === 1 ? 1 : 0.25, 1)
    if (c.embalo > 0) tracao *= 1.06
    if (re) tracao = -tracao
  }
  const sentido = c.u > 0.05 ? 1 : c.u < -0.05 ? -1 : 0
  const pinca = -sentido * freio * c.jeito.freio * (massa / MASSA) * (molhado ? FREIO[c.chuva] : 1) * (1 - 0.2 * presa)
  let freioFrente = pinca * 9500
  let freioTras = pinca * 4500
  const mordida = c.jeito.mordida ?? 1
  freioFrente = limitar(freioFrente, -maxFrente * mordida, maxFrente * mordida)
  if (k.freioDeMao) freioTras = -sentido * maxTras * 0.85
  freioTras = limitar(freioTras, -maxTras * mordida, maxTras * mordida)

  let delta = -limitar(k.volante, -1, 1) * anguloMaximo(c.u) * gasto * curva * (molhado ? aderencia / ASFALTO : 1) * (1 - 0.7 * c.boia) * (1 - 0.6 * presa)
  // Contraesterço: escorregando, as rodas podem apontar para onde o carro está indo
  const deriva = Math.atan2(c.v, Math.max(Math.abs(c.u), 3))
  if (delta * deriva > 0) delta += -k.volante * solta * Math.min(0.5, Math.abs(deriva))
  const base = Math.max(Math.abs(c.u), 3)
  const escFrente = Math.atan2(c.v + EIXO_FRENTE * c.giro, base) - delta * (c.u < 0 ? -1 : 1)
  const escTras = Math.atan2(c.v - EIXO_TRAS * c.giro, base)
  // Círculo de aderência: o que o pneu gasta freando ou acelerando falta na curva
  // O controle de estabilidade guarda boa parte da aderência para a curva
  const sobra = (usado: number, max: number) => Math.sqrt(Math.max(0.85, 1 - (usado / max) ** 2))
  const extra = (curva * aderenciaNaCurva(aderencia, c.u)) / aderencia
  const garra = (arrastando: number) => extra + (arrastando - extra) * solta
  const latFrente = garra(ARRASTANDO.frente) * pneu(escFrente) * maxFrente * sobra(freioFrente, maxFrente)
  const latTras =
    garra(ARRASTANDO.tras) * pneu(escTras) * maxTras * (k.freioDeMao ? 0.4 : 1.15 * sobra(tracao + freioTras, maxTras))
  c.derrapando = Math.abs(c.u) > 8 && Math.abs(escTras) > 0.14

  const resistencia = -sentido * (ROLAGEM + ARRASTO * (1 - 0.5 * c.vacuo) * c.u * c.u + (aderencia < ASFALTO ? 300 + 35 * Math.abs(c.u) : 0))
  const forcaX = tracao + freioFrente + freioTras + resistencia - latFrente * Math.sin(delta)
  const forcaY = latFrente * Math.cos(delta) + latTras
  const torque = EIXO_FRENTE * latFrente * Math.cos(delta) - EIXO_TRAS * latTras

  const uAntes = c.u
  c.u += (forcaX / massa + c.v * c.giro) * dt
  c.v += (forcaY / massa - uAntes * c.giro) * dt
  c.giro += (torque / (INERCIA * massa)) * dt

  // Em baixa velocidade o pneu não escorrega: o carro segue para onde as rodas apontam
  // Atravessado na pista ele ainda está rápido, mesmo sem andar para a frente
  const mistura = limitar((Math.hypot(c.u, c.v * solta) - 1.5) / 4, 0, 1)
  const giroSimples = (c.u * Math.tan(delta)) / ENTRE_EIXOS
  c.giro = c.giro * mistura + giroSimples * (1 - mistura)
  c.v *= mistura < 1 ? 0.85 + 0.15 * mistura : 1
  // Controle de estabilidade: fora do freio de mão, o carro segue o volante sem rodar
  if (!k.freioDeMao) {
    const limite = (curva * aderenciaNaCurva(aderencia, c.u) * gasto * (1 - 0.6 * c.boia) * G) / Math.max(Math.abs(c.u), 1)
    c.giro += (limitar(giroSimples, -limite, limite) - c.giro) * Math.min(1, 6 * dt * (1 - solta))
    c.v *= Math.exp(-4 * dt * (1 - solta))
  }
  // Freio e atrito param o carro sem empurrá-lo para o outro lado
  const atravessado = c.solto > 0 && Math.abs(c.v) > 1.5
  if (motor === 0 && !atravessado && uAntes * c.u <= 0) c.u = 0
  if (motor === 0 && !atravessado && Math.abs(c.u) < 0.08) c.u = 0
  // Parado, virar o volante só mexe as rodas: sem isto o carro andava de lado
  if (!atravessado) c.v *= Math.min(1, Math.abs(c.u) / 0.5)

  // Rodar gasta pouco, curva forte gasta mais e escorregar gasta de verdade
  const deLado = Math.abs(c.v) > 1.5 && Math.hypot(c.u, c.v) > 5 ? Math.min(1, Math.abs(c.v) / 6) : 0
  const travado = k.freioDeMao && Math.abs(c.u) > 5 ? 1 : 0
  const arrastando = Math.max(deLado, travado)
  const rapido = Math.hypot(c.u, c.v)
  esquentar(c.calor, {
    rapido,
    deLado: c.u * c.giro,
    frente: Math.abs(freioFrente) / maxFrente,
    tras: Math.min(1, Math.abs(tracao + freioTras) / maxTras),
    arrastaFrente: deLado * 0.6,
    arrastaTras: arrastando,
    molhado,
  }, dt)
  // Pneu quente demais gasta até 25% a mais
  const fervendo = 1 + 0.25 * limitar((Math.max(...c.calor) - (c.chuva ? 78 : 108)) / 35, 0, 1)
  c.desgaste = Math.min(1, c.desgaste + fervendo * c.jeito.gasto * (molhado ? 0.6 : 1) * (Math.abs(c.u) * (0.000016 + 0.0000028 * Math.abs(c.u * c.giro)) + 0.05 * arrastando) * dt)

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
