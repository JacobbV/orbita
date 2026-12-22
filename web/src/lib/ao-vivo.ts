import type { CoresMini } from '../arte/escola-boneco'
import { apelidoDeAluno, idsDosProfessores, TOPICO_DO_PROFESSOR } from './professor-ao-vivo'
import { supabase } from './supabase'

// Partidas ao vivo entre dois alunos pelo Realtime (Broadcast, canais privados).
// O saguão usa o canal "jogos" só para os desafios. Cada partida tem o seu
// próprio canal ("partida:" + código sorteado), para que as mensagens do jogo
// cheguem só aos dois jogadores. Nada é gravado e a partida não vale pontos.
// As mensagens levam só apelido, cores do boneco e dados do jogo (nunca nome ou
// e-mail).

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
  /** Desafio do professor (chegou pelo canal onde só ele fala). */
  professor?: boolean
  /** Desafio combinado com uma pessoa só (convite do professor): os outros não veem. */
  para?: string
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

/**
 * Lê um desafio. `doProfessor`: veio do canal onde só o professor fala; nos
 * outros canais, um apelido que imita o professor vira "Astronauta".
 */
export function lerOferta(bruto: unknown, agora: number, doProfessor = false): Oferta | null {
  if (!bruto || typeof bruto !== 'object') return null
  const m = bruto as Record<string, unknown>
  const id = texto(m.id, 64)
  const quem = texto(m.quem, 64)
  if (!id || !quem || !FORMATO_DA_PARTIDA.test(id)) return null
  if (m.jogo !== 'xadrez' && m.jogo !== 'futebol') return null
  const para = texto(m.para, 64)
  return { id, quem, apelido: lerApelido(m.apelido, doProfessor), jogo: m.jogo, cores: lerCores(m.cores), visto: agora, ...(doProfessor ? { professor: true } : {}), ...(para ? { para } : {}) }
}

function lerApelido(v: unknown, doProfessor: boolean): string {
  if (typeof v !== 'string' || !v) return doProfessor ? 'Professor' : 'Astronauta'
  const curto = v.slice(0, 40)
  return doProfessor ? curto : apelidoDeAluno(curto)
}

/** Tira ofertas que ficaram quietas e limita a quantidade. */
export function podarOfertas(ofertas: Map<string, Oferta>, agora: number): void {
  for (const [id, o] of ofertas) if (agora - o.visto > OFERTA_SUMIU_APOS_MS) ofertas.delete(id)
  if (ofertas.size > MAX_OFERTAS) {
    const ordem = [...ofertas.values()].sort((a, b) => a.visto - b.visto)
    for (const o of ordem.slice(0, ofertas.size - MAX_OFERTAS)) ofertas.delete(o.id)
  }
}

/** Código de partida: um UUID v4 em minúsculas, igual ao que o banco aceita. */
export const FORMATO_DA_PARTIDA = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export function novaPartida(): string {
  return crypto.randomUUID().toLowerCase()
}

export function topicoDaPartida(id: string): string {
  return `partida:${id}`
}

/** Intervalo entre os "oi" enquanto os dois ainda não se encontraram no canal da partida. */
export const OI_A_CADA_MS = 500

export interface CanalDoSaguao {
  /** `para`: desafio combinado com uma pessoa só. */
  oferecer: (jogo: JogoAoVivo, id: string, apelido: string, cores: CoresMini, para?: string) => void
  cancelar: (id: string) => void
  /** Aceita uma oferta (com = null) ou, sendo o dono dela, confirma o escolhido. */
  aceitar: (id: string, apelido: string, com: string | null, cores: CoresMini) => void
  fechar: () => void
}

export interface OuvintesDoSaguao {
  aoOferta: (o: Oferta) => void
  aoCancelar: (id: string) => void
  /** Alguém aceitou uma oferta, ou quem fez a oferta confirmou (então `com` é o escolhido). */
  aoAceite: (oferta: string, quem: string, apelido: string, com: string | null, cores: CoresMini | null, professor: boolean) => void
  /** Quem foi convidado para um desafio combinado disse "agora não". */
  aoRecusa?: (oferta: string, quem: string, apelido: string) => void
}

type Cliente = ReturnType<typeof supabase>
type Canal = ReturnType<Cliente['channel']>

/** Abre um canal privado e devolve uma função de envio que só manda depois de conectado. */
function abrir(topico: string, preparar: (canal: Canal) => void, aoConectar?: () => void) {
  const cliente = supabase()
  const canal = cliente.channel(topico, { config: { private: true, broadcast: { self: false } } })
  preparar(canal)
  let pronto = false
  canal.subscribe((estado) => {
    const antes = pronto
    pronto = estado === 'SUBSCRIBED'
    if (pronto && !antes) aoConectar?.()
  })
  return {
    enviar: (evento: string, payload: Record<string, unknown>) => {
      if (pronto) void canal.send({ type: 'broadcast', event: evento, payload })
    },
    fechar: () => {
      void cliente.removeChannel(canal)
    },
  }
}

const quemFalou = (p: unknown) => texto((p as Record<string, unknown> | null)?.quem, 64)

/**
 * Saguão: desafios abertos, aceitar e confirmar. Não leva dados de jogo.
 * Os alunos falam no canal "jogos"; o professor (`souProfessor`) fala no canal
 * "professor", onde só ele escreve, e por isso o desafio dele chega com o selo.
 * Todo mundo ouve os dois.
 */
export function entrarNosJogos(meuId: string, o: OuvintesDoSaguao, souProfessor = false): CanalDoSaguao {
  // Contas que falaram pelo canal do professor: no canal aberto, mensagens com esse id são cópias.
  const doProfessor = new Set<string>()
  void idsDosProfessores().then((ids) => {
    for (const id of ids) doProfessor.add(id)
  })
  const preparar = (ehDoProfessor: boolean) => (canal: Canal) => {
    const confiar = (quem: string) => {
      if (ehDoProfessor) {
        doProfessor.add(quem)
        return true
      }
      return !doProfessor.has(quem)
    }
    canal.on('broadcast', { event: 'oferta' }, ({ payload }) => {
      const of = lerOferta(payload, performance.now(), ehDoProfessor)
      if (of && of.quem !== meuId && confiar(of.quem)) o.aoOferta(of)
    })
    canal.on('broadcast', { event: 'cancelar' }, ({ payload }) => {
      const id = texto((payload as Record<string, unknown> | null)?.id, 64)
      if (id) o.aoCancelar(id)
    })
    canal.on('broadcast', { event: 'aceite' }, ({ payload }) => {
      const p = (payload ?? {}) as Record<string, unknown>
      const oferta = texto(p.oferta, 64)
      const quem = quemFalou(p)
      if (oferta && quem && quem !== meuId && confiar(quem)) o.aoAceite(oferta, quem, lerApelido(p.apelido, ehDoProfessor), texto(p.com, 64), lerCores(p.cores), ehDoProfessor)
    })
    canal.on('broadcast', { event: 'recusa' }, ({ payload }) => {
      const p = (payload ?? {}) as Record<string, unknown>
      const oferta = texto(p.oferta, 64)
      const quem = quemFalou(p)
      if (oferta && quem && quem !== meuId && confiar(quem)) o.aoRecusa?.(oferta, quem, lerApelido(p.apelido, ehDoProfessor))
    })
  }
  const alunos = abrir('jogos', preparar(false))
  const professor = abrir(TOPICO_DO_PROFESSOR, preparar(true))
  const enviar = souProfessor ? professor.enviar : alunos.enviar
  return {
    oferecer: (jogo, id, apelido, cores, para) => enviar('oferta', { id, quem: meuId, apelido, jogo, cores, ...(para ? { para } : {}) }),
    cancelar: (id) => enviar('cancelar', { id }),
    aceitar: (id, apelido, com, cores) => enviar('aceite', { oferta: id, quem: meuId, apelido, cores, ...(com ? { com } : {}) }),
    fechar: () => {
      alunos.fechar()
      professor.fechar()
    },
  }
}

/**
 * "Agora não" a um desafio combinado (convite do professor), mandado de fora do
 * saguão: abre o canal "jogos" só para avisar e fecha logo depois.
 */
export function recusarDesafio(oferta: string, meuId: string, apelido: string): void {
  const c = abrir('jogos', () => {}, () => {
    c.enviar('recusa', { oferta, quem: meuId, apelido })
    setTimeout(() => c.fechar(), 1000)
  })
}

export interface CanalDaPartida {
  /** Xadrez: um lance. */
  lance: (n: number, l: { de: number; para: number; promocao?: string }) => void
  /** Futebol: o dono da partida manda o estado do jogo; o colega manda as teclas. */
  estado: (dados: unknown) => void
  entrada: (dados: unknown) => void
  /** Xadrez: recebi o lance número n. */
  visto: (n: number) => void
  /** Xadrez: "estou aqui e estou no lance n" (a cada poucos segundos). */
  sinal: (n: number) => void
  sair: () => void
  fechar: () => void
}

export interface OuvintesDaPartida {
  /** Os dois já estão no canal da partida e se ouviram. Chamado uma vez. */
  aoConectar: () => void
  aoLance: (bruto: unknown) => void
  aoEstado: (bruto: unknown) => void
  aoEntrada: (bruto: unknown) => void
  aoVisto?: (n: number) => void
  aoSinal?: (n: number) => void
  aoSair: () => void
}

/** Número de lance (0 a 1000) recebido pela rede; null se não for. */
export function lerNumero(bruto: unknown): number | null {
  const n = (bruto as Record<string, unknown> | null)?.n
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 1000 ? n : null
}

/**
 * Canal só da partida. Antes de jogar, cada lado manda "oi" a cada meio
 * segundo até ouvir o "oi" do outro; assim ninguém joga para um canal vazio.
 * Mensagens de quem não é o adversário são ignoradas.
 */
export function entrarNaPartida(partida: string, meuId: string, adversario: string, o: OuvintesDaPartida): CanalDaPartida {
  if (!FORMATO_DA_PARTIDA.test(partida)) throw new Error('Código de partida inválido.')
  let conectado = false
  let timer: ReturnType<typeof setInterval> | null = null
  const doAdversario = (p: unknown) => quemFalou(p) === adversario
  const conectar = () => {
    if (conectado) return
    conectado = true
    if (timer) clearInterval(timer)
    timer = null
    o.aoConectar()
  }
  const { enviar, fechar } = abrir(
    topicoDaPartida(partida),
    (canal) => {
      canal.on('broadcast', { event: 'oi' }, ({ payload }) => {
        if (!doAdversario(payload)) return
        // Responde uma vez para o outro lado também saber que estou aqui.
        if ((payload as Record<string, unknown>).eco !== true) enviar('oi', { quem: meuId, eco: true })
        conectar()
      })
      canal.on('broadcast', { event: 'lance' }, ({ payload }) => {
        if (doAdversario(payload)) o.aoLance(payload)
      })
      canal.on('broadcast', { event: 'estado' }, ({ payload }) => {
        if (doAdversario(payload)) o.aoEstado(payload)
      })
      canal.on('broadcast', { event: 'entrada' }, ({ payload }) => {
        if (doAdversario(payload)) o.aoEntrada(payload)
      })
      for (const evento of ['visto', 'sinal'] as const) {
        canal.on('broadcast', { event: evento }, ({ payload }) => {
          const n = lerNumero(payload)
          if (!doAdversario(payload) || n === null) return
          if (evento === 'visto') o.aoVisto?.(n)
          else o.aoSinal?.(n)
        })
      }
      canal.on('broadcast', { event: 'sair' }, ({ payload }) => {
        if (doAdversario(payload)) o.aoSair()
      })
    },
    () => {
      if (conectado) return
      enviar('oi', { quem: meuId })
      timer ??= setInterval(() => enviar('oi', { quem: meuId }), OI_A_CADA_MS)
    },
  )
  return {
    lance: (n, l) => enviar('lance', { partida, quem: meuId, n, de: l.de, para: l.para, ...(l.promocao ? { promocao: l.promocao } : {}) }),
    estado: (dados) => enviar('estado', { partida, quem: meuId, d: dados }),
    entrada: (dados) => enviar('entrada', { partida, quem: meuId, d: dados }),
    visto: (n) => enviar('visto', { partida, quem: meuId, n }),
    sinal: (n) => enviar('sinal', { partida, quem: meuId, n }),
    sair: () => enviar('sair', { partida, quem: meuId }),
    fechar: () => {
      if (timer) clearInterval(timer)
      timer = null
      fechar()
    },
  }
}

/** Desafio combinado por convite do professor: `desafio` (o professor cria com este código, só para `para`) ou `aceitar` (o aluno aceita este código). */
export interface Combinado {
  desafio?: string
  para?: string
  aceitar?: string
}

/** Lê do endereço o convite do professor (`aovivo`, e `desafio` + `para` ou `aceitar`). */
export function lerCombinado(p: URLSearchParams): { jogo: 'xadrez' | 'futebol'; saguao: Combinado } | null {
  const jogo = p.get('aovivo')
  if (jogo !== 'xadrez' && jogo !== 'futebol') return null
  const codigo = (k: string) => {
    const v = p.get(k)
    return v && FORMATO_DA_PARTIDA.test(v) ? v : undefined
  }
  const desafio = codigo('desafio')
  const para = p.get('para')
  const aceitar = codigo('aceitar')
  if (desafio && para && para.length <= 64) return { jogo, saguao: { desafio, para } }
  if (aceitar) return { jogo, saguao: { aceitar } }
  return { jogo, saguao: {} }
}
