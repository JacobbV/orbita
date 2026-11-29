import { aplicar, lancesLegais, type Estado, type Lance, type Tipo } from './xadrez'

// Xadrez ao vivo entre dois alunos (o saguão e o canal ficam em ao-vivo.ts).
// Cada navegador confere se o lance do colega é legal antes de aceitar.

const TIPOS_DE_PROMOCAO: readonly string[] = ['q', 'r', 'b', 'n']

function texto(v: unknown, max: number): string | null {
  return typeof v === 'string' && v.length > 0 && v.length <= max ? v : null
}

export interface LanceRecebido {
  partida: string
  quem: string
  /** Número do meio-lance, começando em 1. */
  n: number
  de: number
  para: number
  promocao?: Tipo
}

export function lerLance(bruto: unknown): LanceRecebido | null {
  if (!bruto || typeof bruto !== 'object') return null
  const m = bruto as Record<string, unknown>
  const partida = texto(m.partida, 64)
  const quem = texto(m.quem, 64)
  const inteiro = (v: unknown, de: number, ate: number) => (typeof v === 'number' && Number.isInteger(v) && v >= de && v <= ate ? v : null)
  const n = inteiro(m.n, 1, 1000)
  const de = inteiro(m.de, 0, 63)
  const para = inteiro(m.para, 0, 63)
  if (!partida || !quem || n === null || de === null || para === null) return null
  const promocao = typeof m.promocao === 'string' && TIPOS_DE_PROMOCAO.includes(m.promocao) ? (m.promocao as Tipo) : undefined
  return { partida, quem, n, de, para, ...(promocao ? { promocao } : {}) }
}

/**
 * Aplica o lance do colega se ele for legal na posição atual.
 * Devolve o novo estado e o lance feito, ou null se o lance for inválido.
 */
export function aplicarLanceDoColega(estado: Estado, l: Pick<LanceRecebido, 'de' | 'para' | 'promocao'>): { estado: Estado; lance: Lance } | null {
  const legal = lancesLegais(estado, l.de).find((x) => x.para === l.para && (x.promocao ? x.promocao === (l.promocao ?? 'q') : true))
  if (!legal) return null
  return { estado: aplicar(estado, legal), lance: legal }
}

