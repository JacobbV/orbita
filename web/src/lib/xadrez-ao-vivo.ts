import { supabase } from './supabase'
import { aplicar, lancesLegais, type Estado, type Lance, type Tipo } from './xadrez'

// Xadrez ao vivo entre dois alunos, pelo Realtime (Broadcast, canal privado
// "xadrez"). Nada é gravado no banco e a partida não vale pontos: é só para
// jogar com um colega. As mensagens levam só apelido e o lance; cada navegador
// confere se o lance do colega é legal antes de aceitar.

export const OFERTA_SUMIU_APOS_MS = 9000
export const MAX_OFERTAS = 30

export interface Oferta {
  id: string
  quem: string
  /** Apelido sorteado; nunca o nome real. */
  apelido: string
  /** performance.now() local do último sinal. */
  visto: number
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

const TIPOS_DE_PROMOCAO: readonly string[] = ['q', 'r', 'b', 'n']

function texto(v: unknown, max: number): string | null {
  return typeof v === 'string' && v.length > 0 && v.length <= max ? v : null
}

export function lerOferta(bruto: unknown, agora: number): Oferta | null {
  if (!bruto || typeof bruto !== 'object') return null
  const m = bruto as Record<string, unknown>
  const id = texto(m.id, 64)
  const quem = texto(m.quem, 64)
  if (!id || !quem) return null
  return { id, quem, apelido: typeof m.apelido === 'string' && m.apelido ? m.apelido.slice(0, 40) : 'Astronauta', visto: agora }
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

/** Tira ofertas que ficaram quietas e limita a quantidade. */
export function podarOfertas(ofertas: Map<string, Oferta>, agora: number): void {
  for (const [id, o] of ofertas) if (agora - o.visto > OFERTA_SUMIU_APOS_MS) ofertas.delete(id)
  if (ofertas.size > MAX_OFERTAS) {
    const ordem = [...ofertas.values()].sort((a, b) => a.visto - b.visto)
    for (const o of ordem.slice(0, ofertas.size - MAX_OFERTAS)) ofertas.delete(o.id)
  }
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

export interface CanalDoXadrez {
  oferecer: (id: string, apelido: string) => void
  cancelar: (id: string) => void
  /** Aceita uma oferta (com = null) ou, sendo o dono dela, confirma o escolhido. */
  aceitar: (id: string, apelido: string, com: string | null) => void
  lance: (partida: string, n: number, l: Lance) => void
  sair: (partida: string) => void
  fechar: () => void
}

export interface OuvintesDoXadrez {
  aoOferta: (o: Oferta) => void
  aoCancelar: (id: string) => void
  /** Alguém aceitou uma oferta, ou quem fez a oferta confirmou (então `com` é o escolhido). */
  aoAceite: (oferta: string, quem: string, apelido: string, com: string | null) => void
  aoLance: (l: LanceRecebido) => void
  aoSair: (partida: string, quem: string) => void
}

export function entrarNoXadrez(meuId: string, o: OuvintesDoXadrez): CanalDoXadrez {
  const cliente = supabase()
  const canal = cliente.channel('xadrez', { config: { private: true, broadcast: { self: false } } })
  canal.on('broadcast', { event: 'oferta' }, ({ payload }) => {
    const of = lerOferta(payload, performance.now())
    if (of && of.quem !== meuId) o.aoOferta(of)
  })
  canal.on('broadcast', { event: 'cancelar' }, ({ payload }) => {
    const id = texto((payload as Record<string, unknown> | null)?.id, 64)
    if (id) o.aoCancelar(id)
  })
  canal.on('broadcast', { event: 'aceite' }, ({ payload }) => {
    const p = (payload ?? {}) as Record<string, unknown>
    const oferta = texto(p.oferta, 64)
    const quem = texto(p.quem, 64)
    if (oferta && quem && quem !== meuId) o.aoAceite(oferta, quem, typeof p.apelido === 'string' && p.apelido ? p.apelido.slice(0, 40) : 'Astronauta', texto(p.com, 64))
  })
  canal.on('broadcast', { event: 'lance' }, ({ payload }) => {
    const l = lerLance(payload)
    if (l && l.quem !== meuId) o.aoLance(l)
  })
  canal.on('broadcast', { event: 'sair' }, ({ payload }) => {
    const p = (payload ?? {}) as Record<string, unknown>
    const partida = texto(p.partida, 64)
    const quem = texto(p.quem, 64)
    if (partida && quem && quem !== meuId) o.aoSair(partida, quem)
  })
  let pronto = false
  canal.subscribe((estado) => {
    pronto = estado === 'SUBSCRIBED'
  })
  const enviar = (evento: string, payload: Record<string, unknown>) => {
    if (pronto) void canal.send({ type: 'broadcast', event: evento, payload })
  }
  return {
    oferecer: (id, apelido) => enviar('oferta', { id, quem: meuId, apelido }),
    cancelar: (id) => enviar('cancelar', { id }),
    aceitar: (id, apelido, com) => enviar('aceite', { oferta: id, quem: meuId, apelido, ...(com ? { com } : {}) }),
    lance: (partida, n, l) => enviar('lance', { partida, quem: meuId, n, de: l.de, para: l.para, ...(l.promocao ? { promocao: l.promocao } : {}) }),
    sair: (partida) => enviar('sair', { partida, quem: meuId }),
    fechar: () => {
      void cliente.removeChannel(canal)
    },
  }
}
