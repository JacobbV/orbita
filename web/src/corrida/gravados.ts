// Motores de verdade: trechos de gravações livres (CC0), cada um em um giro,
// preparados por scripts/motores-gravados.py. Origem e licenças em CREDITS.md.
import type { NomeDoEstilo } from './carro3d'
import somEsportivo from './motores/esportivo.mp3?url&inline'
import trechosEsportivo from './motores/esportivo.json'
import somGt from './motores/gt.mp3?url&inline'
import trechosGt from './motores/gt.json'
import somHatch from './motores/hatch.mp3?url&inline'
import trechosHatch from './motores/hatch.json'
import somPrototipo from './motores/prototipo.mp3?url&inline'
import trechosPrototipo from './motores/prototipo.json'
import somSeda from './motores/seda.mp3?url&inline'
import trechosSeda from './motores/seda.json'
import somSuv from './motores/suv.mp3?url&inline'
import trechosSuv from './motores/suv.json'

interface Gravacao {
  som: string
  /** Cada trecho tem `n` amostras, um número inteiro de ciclos do motor e uma sobra de cada lado. */
  trechos: { taxa: number; sobra: number; trechos: { tipo: string; ciclos: number; n: number }[] }
  /** Giro em ponto morto e no limite. */
  giro: [number, number]
}

export const GRAVADOS: Record<NomeDoEstilo, Gravacao> = {
  esportivo: { som: somEsportivo, trechos: trechosEsportivo, giro: [1080, 5600] },
  gt: { som: somGt, trechos: trechosGt, giro: [713, 6700] },
  hatch: { som: somHatch, trechos: trechosHatch, giro: [974, 6900] },
  suv: { som: somSuv, trechos: trechosSuv, giro: [729, 3250] },
  seda: { som: somSeda, trechos: trechosSeda, giro: [1209, 5600] },
  prototipo: { som: somPrototipo, trechos: trechosPrototipo, giro: [841, 4200] },
}

export interface Trecho {
  tipo: string
  rpm: number
  dados: Float32Array
}

const PONTOS = 256

/** Um ciclo médio do trecho: o desenho da onda que se repete a cada duas voltas do motor. */
function cicloMedio(x: Float32Array, ciclos: number) {
  const y = new Float32Array(PONTOS)
  const passo = x.length / ciclos
  for (let c = 0; c < ciclos; c++) for (let i = 0; i < PONTOS; i++) y[i]! += x[Math.floor((c + i / PONTOS) * passo)]!
  return y
}

/** Gira os trechos para as explosões caírem no mesmo instante; sem isso, dois giros misturados se anulam. */
export function alinhar(trechos: { dados: Float32Array; ciclos: number }[]) {
  let antes: Float32Array | undefined
  return trechos.map(({ dados, ciclos }) => {
    let giro = 0
    const meu = cicloMedio(dados, ciclos)
    if (antes) {
      let melhor = -Infinity
      for (let d = 0; d < PONTOS; d++) {
        let soma = 0
        for (let i = 0; i < PONTOS; i++) soma += antes[i]! * meu[(i + d) % PONTOS]!
        if (soma > melhor) [melhor, giro] = [soma, d]
      }
    }
    antes = meu.map((_, i) => meu[(i + giro) % PONTOS]!)
    const corte = Math.round((giro / PONTOS) * (dados.length / ciclos))
    const saida = new Float32Array(dados.length)
    saida.set(dados.subarray(corte))
    saida.set(dados.subarray(0, corte), dados.length - corte)
    return saida
  })
}

/** Abre a gravação de um carro e separa os trechos. */
export async function abrirGravacao(ctx: BaseAudioContext, estilo: NomeDoEstilo): Promise<Trecho[]> {
  const { som, trechos: { taxa, sobra, trechos } } = GRAVADOS[estilo]
  const cru = Uint8Array.from(atob(som.slice(som.indexOf(',') + 1)), (c) => c.charCodeAt(0))
  const fita = (await ctx.decodeAudioData(cru.buffer)).getChannelData(0)
  const escala = ctx.sampleRate / taxa
  let onde = 0
  const partes = trechos.map(({ n, ciclos }) => {
    const inicio = Math.round((onde + sobra) * escala)
    onde += n + sobra * 2
    return { dados: fita.slice(inicio, inicio + Math.round(n * escala)), ciclos }
  })
  return alinhar(partes).map((dados, i) => ({ tipo: trechos[i]!.tipo, dados, rpm: (trechos[i]!.ciclos * 120 * ctx.sampleRate) / dados.length }))
}
