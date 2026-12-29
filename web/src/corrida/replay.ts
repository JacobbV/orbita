// Grava a corrida enquanto ela acontece e mostra de novo, em qualquer ponto.
import type { Participante } from './corrida'
import { novoEstrago, refazer } from './estrago'
import { novoCarro } from './fisica'

/** Fotografias por segundo; entre duas, o replay calcula o meio do caminho. */
const POR_SEGUNDO = 30
/** Números guardados por carro em cada fotografia. */
const CAMPOS = 25
/** Depois disso para de gravar, para não encher a memória. */
const LIMITE = 15 * 60

export interface Lance {
  t: number
  tipo: 'ultrapassou' | 'perdeu' | 'batida'
}

const menorAngulo = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export function criarGravacao(quantos: number) {
  const porFoto = quantos * CAMPOS
  let dados = new Float32Array(porFoto * POR_SEGUNDO * 60)
  const tempos: number[] = []
  const lances: Lance[] = []
  /** Batidas de cada carro, na ordem em que aconteceram. */
  let diarios: Participante['estrago']['diario'][] = []
  const pancadas = new Float32Array(quantos)
  let lugar = 0
  let ultimaBatida = -Infinity

  /** Acrescenta o instante atual. `eu` é a posição do jogador na lista. */
  function gravar(t: number, participantes: readonly Participante[], lugarAgora: number) {
    // A pancada dura um quadro só: guarda a maior até a próxima fotografia
    participantes.forEach((p, i) => (pancadas[i] = Math.max(pancadas[i]!, p.impacto)))
    const eu = participantes.length - 1
    if (participantes[eu]!.impacto > 3 && t - ultimaBatida > 4) {
      lances.push({ t, tipo: 'batida' })
      ultimaBatida = t
    }
    // Nos primeiros segundos as posições trocam a toda hora
    if (lugar && lugarAgora !== lugar && t > 4) lances.push({ t, tipo: lugarAgora < lugar ? 'ultrapassou' : 'perdeu' })
    lugar = lugarAgora
    const ultimo = tempos[tempos.length - 1]
    if (t > LIMITE || (ultimo !== undefined && t - ultimo < 1 / POR_SEGUNDO - 0.001)) return
    const n = tempos.length
    if ((n + 1) * porFoto > dados.length) {
      const maior = new Float32Array(dados.length * 2)
      maior.set(dados)
      dados = maior
    }
    tempos.push(t)
    diarios = participantes.map((p) => p.estrago.diario)
    participantes.forEach((p, i) => {
      const { carro: c, comandos: k } = p
      dados.set(
        [c.x, c.z, c.direcao, c.u, c.v, c.giro, c.rpm, k.volante, k.acelerador, k.freio, p.lado, p.s, c.desgaste, c.vacuo, c.marcha, c.troca, (c.derrapando ? 1 : 0) + (k.freioDeMao ? 2 : 0), pancadas[i]!, p.trocando, p.pronto ? 1 : 0, p.estrago.diario.length, ...c.calor],
        n * porFoto + i * CAMPOS,
      )
    })
    pancadas.fill(0)
  }

  /** Bonecos com a mesma forma dos participantes, para a cena desenhar sem saber que é replay. */
  function bonecos(participantes: readonly Participante[]): Participante[] {
    return participantes.map((p) => ({ ...p, carro: { ...novoCarro(), chuva: p.carro.chuva }, comandos: { volante: 0, acelerador: 0, freio: 0, freioDeMao: false }, impacto: 0, estrago: novoEstrago(), piloto: null }))
  }

  function foto(t: number) {
    let [a, b] = [0, tempos.length - 1]
    while (a < b) {
      const m = (a + b + 1) >> 1
      if (tempos[m]! <= t) a = m
      else b = m - 1
    }
    return a
  }

  let fotoAntes = -1
  /** Põe os bonecos no instante `t`. */
  function ler(t: number, lista: Participante[]) {
    if (!tempos.length) return
    const n = foto(t)
    const m = Math.min(n + 1, tempos.length - 1)
    const f = m === n ? 0 : Math.min(1, Math.max(0, (t - tempos[n]!) / (tempos[m]! - tempos[n]!)))
    lista.forEach((p, i) => {
      const [a, b] = [n * porFoto + i * CAMPOS, m * porFoto + i * CAMPOS]
      // Quem foi recolocado na pista aparece no lugar novo, sem atravessar o mapa
      const pulou = Math.hypot(dados[b]! - dados[a]!, dados[b + 1]! - dados[a + 1]!) > 8
      const meio = (k: number) => dados[a + k]! + (pulou ? 0 : (dados[b + k]! - dados[a + k]!) * f)
      const c = p.carro
      c.x = meio(0)
      c.z = meio(1)
      c.direcao = dados[a + 2]! + (pulou ? 0 : menorAngulo(dados[b + 2]! - dados[a + 2]!) * f)
      c.u = meio(3)
      c.v = meio(4)
      c.giro = meio(5)
      c.rpm = meio(6)
      p.comandos.volante = meio(7)
      p.comandos.acelerador = dados[a + 8]!
      p.comandos.freio = dados[a + 9]!
      p.lado = meio(10)
      p.s = dados[a + 11]!
      c.desgaste = meio(12)
      c.vacuo = meio(13)
      for (let j = 0; j < 4; j++) c.calor[j] = meio(21 + j)
      c.marcha = dados[a + 14]!
      c.troca = dados[a + 15]!
      const chaves = dados[a + 16]!
      c.derrapando = chaves % 2 === 1
      p.comandos.freioDeMao = chaves >= 2
      p.trocando = dados[a + 18]!
      p.pronto = dados[a + 19]! > 0
      // Voltou no tempo: começa do carro inteiro
      const batidas = dados[a + 20]!
      if (batidas < p.estrago.diario.length) p.estrago = novoEstrago()
      refazer(p.estrago, diarios[i] ?? [], batidas)
      p.impacto = n !== fotoAntes ? dados[a + 17]! : 0
    })
    fotoAntes = n
  }

  return {
    gravar,
    ler,
    bonecos,
    lances,
    /** Último instante gravado, em segundos. */
    fim: () => tempos[tempos.length - 1] ?? 0,
  }
}
export type Gravacao = ReturnType<typeof criarGravacao>
