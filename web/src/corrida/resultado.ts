// Pontos, dica do fim da corrida e recordes guardados no aparelho.
import type { Nivel } from './corrida'
import { guardou } from './mudancas'

export const AJUDAS = {
  iniciante: { nome: 'Iniciante', texto: 'Linha guia no chão e freio automático antes das curvas.', vale: 0.8, linha: true, freio: true },
  linha: { nome: 'Linha guia', texto: 'A linha mostra o caminho: verde acelera, vermelho freia.', vale: 1, linha: true, freio: false },
  nenhuma: { nome: 'Sem ajudas', texto: 'Só você e o carro. Vale 10% mais pontos.', vale: 1.1, linha: false, freio: false },
} as const
export type Ajuda = keyof typeof AJUDAS

const POR_LUGAR = [500, 380, 290, 220, 160, 110]
const POR_NIVEL: Record<Nivel, number> = { facil: 1, medio: 1.5, dificil: 2 }
const POR_VOLTA_LIMPA = 50

/** Volta limpa é a que não sai do asfalto. */
export function pontuar(lugar: number, nivel: Nivel, voltasLimpas: number, ajuda: Ajuda) {
  return Math.round(((POR_LUGAR[lugar - 1] ?? 0) * POR_NIVEL[nivel] + voltasLimpas * POR_VOLTA_LIMPA) * AJUDAS[ajuda].vale)
}

/** Número (a partir de 1) da curva mais próxima antes ou logo depois de `s`. */
export function curvaEm(s: number, comecos: number[], volta: number) {
  let melhor = 0
  let menor = Infinity
  comecos.forEach((c, i) => {
    const d = (s - c + 40 + volta) % volta
    if (d < menor) {
      menor = d
      melhor = i + 1
    }
  })
  return melhor
}

/** `saidas`: em que curvas o carro saiu do asfalto, na ordem. */
export function dica(saidas: number[], lugar: number, voltas: number[], desgaste = 0, semParada = false) {
  if (semParada) return 'faltou parar nos boxes, por isso entraram 30 segundos no seu tempo. A entrada fica à direita, no começo da reta.'
  if (desgaste > 0.7) return 'seus pneus acabaram antes da hora. Escorregue menos e use pouco o freio de mão.'
  if (saidas.length > 0) {
    const vezes = new Map<number, number>()
    for (const c of saidas) vezes.set(c, (vezes.get(c) ?? 0) + 1)
    const [curva, n] = [...vezes].sort((a, b) => b[1] - a[1])[0]!
    return `na curva ${curva} o carro saiu da pista${n > 1 ? ` ${n} vezes` : ''}. Freie um pouco antes.`
  }
  if (lugar === 1) return 'corrida limpa e em primeiro! Tente um nível acima.'
  // A primeira volta sai parada da largada, por isso fica fora da conta
  const embaladas = voltas.slice(1).filter((v) => v < Math.min(...voltas) + 12)
  if (Math.max(...embaladas) - Math.min(...embaladas) > 3) return 'suas voltas variaram bastante. Repita o ritmo da mais rápida.'
  return 'você não saiu da pista. Agora freie um pouco mais tarde e acelere mais cedo na saída.'
}

export interface Corrida { pontos: number; tempo: number; lugar: number; nivel: Nivel }
export interface Recordes { volta: number | null; corridas: Corrida[] }

/** Cada pista tem os seus recordes. */
const chave = (pista: string) => `corrida-realista:${pista}`
const memoria: Record<string, Recordes> = {}

/** O aparelho recebeu outro jogo salvo: lê de novo. */
export const esquecerRecordes = () => Object.keys(memoria).forEach((k) => delete memoria[k])

export function lerRecordes(pista: string): Recordes {
  try {
    const r = JSON.parse(localStorage.getItem(chave(pista)) ?? 'null') as Recordes | null
    if (r && Array.isArray(r.corridas)) memoria[pista] = r
  } catch {
    // Navegador sem armazenamento: vale só enquanto a página estiver aberta
  }
  return (memoria[pista] ??= { volta: null, corridas: [] })
}

/** Melhor volta feita na classificação. Diz se foi recorde. */
export function guardarVolta(pista: string, volta: number) {
  const antes = lerRecordes(pista)
  if (antes.volta !== null && volta >= antes.volta) return false
  gravar(pista, { ...antes, volta })
  return true
}

function gravar(pista: string, r: Recordes) {
  memoria[pista] = r
  try {
    localStorage.setItem(chave(pista), JSON.stringify(r))
  } catch {
    // Sem armazenamento: fica na memória
  }
  guardou()
}

/** Guarda a corrida entre as cinco melhores e diz se houve recorde. */
export function guardar(pista: string, corrida: Corrida, melhorVolta: number) {
  const antes = lerRecordes(pista)
  const recorde = {
    volta: antes.volta === null || melhorVolta < antes.volta,
    pontos: corrida.pontos > (antes.corridas[0]?.pontos ?? 0),
  }
  gravar(pista, {
    volta: recorde.volta ? melhorVolta : antes.volta,
    corridas: [...antes.corridas, corrida].sort((a, b) => b.pontos - a.pontos || a.tempo - b.tempo).slice(0, 5),
  })
  return recorde
}
