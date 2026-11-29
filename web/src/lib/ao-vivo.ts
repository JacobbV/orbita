import type { CoresMini } from '../arte/escola-boneco'
import { supabase } from './supabase'

// Partidas ao vivo entre dois alunos pelo Realtime (Broadcast, canal privado
// "jogos"). Nada é gravado e a partida não vale pontos. As mensagens levam só
// apelido, cores do boneco e dados do jogo (nunca nome ou e-mail).

export type JogoAoVivo = 'xadrez' | 'futebol'

export const OFERTA_SUMIU_APOS_MS = 9000
export const MAX_OFERTAS = 30

export interface Oferta {
  id: string
  quem: string
  /** Apelido sorteado; nunca o nome real. */
  apelido: string
  jogo: JogoAoVivo
  cores: CoresMini | null
  /** performance.now() local do último sinal. */
  visto: number
}

export function texto(v: unknown, max: number): string | null {
  return typeof v === 'string' && v.length > 0 && v.length <= max ? v : null
}

const cor = (v: unknown) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)

/** Cores do boneco recebidas pela rede; null se algo não parecer uma cor. */
export function lerCores(bruto: unknown): CoresMini | null {
  if (!bruto || typeof bruto !== 'object') return null
  const c = bruto as Record<string, unknown>
  const pele = cor(c.pele)
  const cabelo = cor(c.cabelo)
  const camisa = cor(c.camisa)
  const calca = cor(c.calca)
  const calcado = cor(c.calcado)
  if (!pele || !cabelo || !camisa || !calca || !calcado) return null
  return { pele, cabelo, camisa, calca, calcado, longo: c.longo === true, careca: c.careca === true, detalhe: cor(c.detalhe) }
}

export function lerOferta(bruto: unknown, agora: number): Oferta | null {
  if (!bruto || typeof bruto !== 'object') return null
  const m = bruto as Record<string, unknown>
  const id = texto(m.id, 64)
  const quem = texto(m.quem, 64)
  if (!id || !quem) return null
  if (m.jogo !== 'xadrez' && m.jogo !== 'futebol') return null
  return { id, quem, apelido: typeof m.apelido === 'string' && m.apelido ? m.apelido.slice(0, 40) : 'Astronauta', jogo: m.jogo, cores: lerCores(m.cores), visto: agora }
}

/** Tira ofertas que ficaram quietas e limita a quantidade. */
export function podarOfertas(ofertas: Map<string, Oferta>, agora: number): void {
  for (const [id, o] of ofertas) if (agora - o.visto > OFERTA_SUMIU_APOS_MS) ofertas.delete(id)
  if (ofertas.size > MAX_OFERTAS) {
    const ordem = [...ofertas.values()].sort((a, b) => a.visto - b.visto)
    for (const o of ordem.slice(0, ofertas.size - MAX_OFERTAS)) ofertas.delete(o.id)
  }
}

export interface CanalDosJogos {
  oferecer: (jogo: JogoAoVivo, id: string, apelido: string, cores: CoresMini) => void
  cancelar: (id: string) => void
  /** Aceita uma oferta (com = null) ou, sendo o dono dela, confirma o escolhido. */
  aceitar: (id: string, apelido: string, com: string | null, cores: CoresMini) => void
  /** Xadrez: um lance. */
  lance: (partida: string, n: number, l: { de: number; para: number; promocao?: string }) => void
  /** Futebol: o dono da partida manda o estado do jogo; o colega manda as teclas. */
  estado: (partida: string, dados: unknown) => void
  entrada: (partida: string, dados: unknown) => void
  sair: (partida: string) => void
  fechar: () => void
}

export interface OuvintesDosJogos {
  aoOferta: (o: Oferta) => void
  aoCancelar: (id: string) => void
  /** Alguém aceitou uma oferta, ou quem fez a oferta confirmou (então `com` é o escolhido). */
  aoAceite: (oferta: string, quem: string, apelido: string, com: string | null, cores: CoresMini | null) => void
  aoLance: (bruto: unknown) => void
  aoEstado: (bruto: unknown) => void
  aoEntrada: (bruto: unknown) => void
  aoSair: (partida: string, quem: string) => void
}

export function entrarNosJogos(meuId: string, o: OuvintesDosJogos): CanalDosJogos {
  const cliente = supabase()
  const canal = cliente.channel('jogos', { config: { private: true, broadcast: { self: false } } })
  const quemFalou = (p: unknown) => texto((p as Record<string, unknown> | null)?.quem, 64)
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
    const quem = quemFalou(p)
    if (oferta && quem && quem !== meuId) o.aoAceite(oferta, quem, typeof p.apelido === 'string' && p.apelido ? p.apelido.slice(0, 40) : 'Astronauta', texto(p.com, 64), lerCores(p.cores))
  })
  canal.on('broadcast', { event: 'lance' }, ({ payload }) => {
    if (quemFalou(payload) !== meuId) o.aoLance(payload)
  })
  canal.on('broadcast', { event: 'estado' }, ({ payload }) => {
    if (quemFalou(payload) !== meuId) o.aoEstado(payload)
  })
  canal.on('broadcast', { event: 'entrada' }, ({ payload }) => {
    if (quemFalou(payload) !== meuId) o.aoEntrada(payload)
  })
  canal.on('broadcast', { event: 'sair' }, ({ payload }) => {
    const p = (payload ?? {}) as Record<string, unknown>
    const partida = texto(p.partida, 64)
    const quem = quemFalou(p)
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
    oferecer: (jogo, id, apelido, cores) => enviar('oferta', { id, quem: meuId, apelido, jogo, cores }),
    cancelar: (id) => enviar('cancelar', { id }),
    aceitar: (id, apelido, com, cores) => enviar('aceite', { oferta: id, quem: meuId, apelido, cores, ...(com ? { com } : {}) }),
    lance: (partida, n, l) => enviar('lance', { partida, quem: meuId, n, de: l.de, para: l.para, ...(l.promocao ? { promocao: l.promocao } : {}) }),
    estado: (partida, dados) => enviar('estado', { partida, quem: meuId, d: dados }),
    entrada: (partida, dados) => enviar('entrada', { partida, quem: meuId, d: dados }),
    sair: (partida) => enviar('sair', { partida, quem: meuId }),
    fechar: () => {
      void cliente.removeChannel(canal)
    },
  }
}
