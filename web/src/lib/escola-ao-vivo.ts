// Escola ao vivo: posição dos colegas pelo Realtime (canal privado "escola").
// * Broadcast: a posição só enquanto o boneco anda (até 5 vezes por segundo).
// * Presença: onde cada um está parado. Quem entra recebe a lista na hora, e
//   quem sai some na hora (vira "off" no último lugar).
// A mensagem leva só apelido, cores do boneco e posição (nunca nome ou e-mail).

import type { CoresMini } from '../arte/escola-boneco'
import type { Andar } from '../arte/escola'
import type { Direcao, Quadro } from '../arte/escola-boneco'
import { supabase } from './supabase'
import { apelidoDeAluno, idsDosProfessores, TOPICO_DO_PROFESSOR } from './professor-ao-vivo'

export interface Colega {
  id: string
  /** Apelido sorteado; nunca o nome real. */
  apelido: string
  cores: CoresMini
  andar: Andar
  x: number
  y: number
  direcao: Direcao
  quadro: Quadro
  sentado: boolean
  /** performance.now() local da última mensagem. */
  visto: number
  /** Pontos recebidos, para a tela deslizar o boneco entre eles. */
  amostras?: Amostra[]
  /** Está na Presença do canal (parado, mas online). */
  presente?: boolean
  /** Offline: aparece apagado no último lugar guardado no banco. */
  off?: boolean
  /** Chegou pelo canal onde só o professor fala: mostra o selo de professor. */
  professor?: boolean
  /** Professor marcou "Ocupado". */
  ocupado?: boolean
}

export interface Amostra {
  t: number
  x: number
  y: number
}

/** Quanto tempo sem notícia até o colega (fora da Presença) sumir do mapa. */
export const SUMIU_APOS_MS = 15000
/** A tela mostra o colega um pouco no passado, para sempre ter dois pontos entre os quais deslizar. */
export const ATRASO_MS = 220
/** Depois do último ponto, continua andando na mesma direção por no máximo esse tempo. */
const PREVER_MS = 150
/** Salto maior que isso (escada, volta de outro lugar) não desliza: vai direto. */
const SALTO_MAX = 64
const MAX_AMOSTRAS = 8
/** Mais colegas que isso na tela não cabem: o resto some para o aparelho aguentar. */
export const MAX_COLEGAS = 60

const DIRECOES: readonly string[] = ['baixo', 'cima', 'esquerda', 'direita']

/**
 * Lê uma mensagem do canal; devolve null se não parecer uma posição válida.
 * `doProfessor`: veio do canal onde só o professor fala. Nos outros canais,
 * um apelido que imita o professor vira "Astronauta".
 */
export function lerColega(bruto: unknown, agora: number, doProfessor = false): Colega | null {
  if (!bruto || typeof bruto !== 'object') return null
  const m = bruto as Record<string, unknown>
  const cores = m.cores as Partial<CoresMini> | undefined
  if (typeof m.id !== 'string' || m.id.length > 64) return null
  if (typeof m.x !== 'number' || typeof m.y !== 'number' || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return null
  if (m.andar !== 'terreo' && m.andar !== 'superior') return null
  if (typeof m.direcao !== 'string' || !DIRECOES.includes(m.direcao)) return null
  if (!cores || typeof cores.pele !== 'string' || typeof cores.cabelo !== 'string' || typeof cores.camisa !== 'string' || typeof cores.calca !== 'string' || typeof cores.calcado !== 'string') return null
  const cor = (v: unknown) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)
  const pele = cor(cores.pele)
  const cabelo = cor(cores.cabelo)
  const camisa = cor(cores.camisa)
  const calca = cor(cores.calca)
  const calcado = cor(cores.calcado)
  if (!pele || !cabelo || !camisa || !calca || !calcado) return null
  return {
    id: m.id,
    apelido: typeof m.apelido === 'string' && m.apelido ? (doProfessor ? m.apelido.slice(0, 40) : apelidoDeAluno(m.apelido.slice(0, 40))) : doProfessor ? 'Professor' : 'Astronauta',
    cores: { pele, cabelo, camisa, calca, calcado, longo: cores.longo === true, careca: cores.careca === true, detalhe: cor(cores.detalhe) },
    andar: m.andar,
    x: Math.max(0, Math.min(2000, m.x)),
    y: Math.max(0, Math.min(2000, m.y)),
    direcao: m.direcao as Direcao,
    quadro: m.quadro === 1 || m.quadro === 2 ? m.quadro : 0,
    sentado: m.sentado === true,
    visto: agora,
    ...(doProfessor ? { professor: true } : {}),
    ...(doProfessor && m.ocupado === true ? { ocupado: true } : {}),
  }
}

/**
 * Junta uma posição nova ao colega que já está no mapa, guardando os pontos
 * para a tela deslizar entre eles. Mudou de andar ou saltou longe: começa de novo.
 */
export function receberColega(colegas: Map<string, Colega>, novo: Colega): Colega {
  const antes = colegas.get(novo.id)
  const ponto: Amostra = { t: novo.visto, x: novo.x, y: novo.y }
  let amostras: Amostra[] = [ponto]
  if (antes && !antes.off && antes.andar === novo.andar && antes.amostras && antes.amostras.length > 0) {
    const ultimo = antes.amostras[antes.amostras.length - 1]
    if (ultimo && Math.hypot(ultimo.x - novo.x, ultimo.y - novo.y) <= SALTO_MAX && novo.visto >= ultimo.t) {
      amostras = [...antes.amostras, ponto].slice(-MAX_AMOSTRAS)
    }
  }
  const junto: Colega = { ...novo, amostras, presente: novo.presente ?? antes?.presente ?? false, off: false }
  colegas.set(novo.id, junto)
  return junto
}

/** Onde desenhar o colega agora: entre os dois pontos recebidos em volta de (agora - ATRASO_MS). */
export function posicaoNaTela(c: Colega, agora: number): { x: number; y: number } {
  const a = c.amostras
  if (!a || a.length === 0 || c.off) return { x: c.x, y: c.y }
  const t = agora - ATRASO_MS
  const primeiro = a[0]
  if (!primeiro || t <= primeiro.t) return primeiro ? { x: primeiro.x, y: primeiro.y } : { x: c.x, y: c.y }
  for (let i = 1; i < a.length; i++) {
    const p = a[i - 1]
    const q = a[i]
    if (p && q && t <= q.t) {
      const f = q.t > p.t ? (t - p.t) / (q.t - p.t) : 1
      return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f }
    }
  }
  // Passou do último ponto: segue um pouco na mesma direção e para.
  const q = a[a.length - 1]
  const p = a[a.length - 2]
  if (!q) return { x: c.x, y: c.y }
  if (!p || q.t <= p.t) return { x: q.x, y: q.y }
  const alem = Math.min(t - q.t, PREVER_MS)
  // Sem notícia por mais que um intervalo de envio: o colega parou.
  if (t - q.t > PREVER_MS * 2) return { x: q.x, y: q.y }
  const vx = (q.x - p.x) / (q.t - p.t)
  const vy = (q.y - p.y) / (q.t - p.t)
  return { x: q.x + vx * alem, y: q.y + vy * alem }
}

/** Saiu do canal: fica "off" no lugar onde estava. */
export function marcarOff(colegas: Map<string, Colega>, id: string): void {
  const c = colegas.get(id)
  if (!c) return
  colegas.set(id, { ...c, off: true, presente: false, quadro: 0, amostras: [] })
}

/** Tira quem ficou quieto por tempo demais e limita a quantidade. Quem está na Presença ou "off" fica. */
export function podarColegas(colegas: Map<string, Colega>, agora: number): void {
  for (const [id, c] of colegas) if (!c.presente && !c.off && agora - c.visto > SUMIU_APOS_MS) colegas.delete(id)
  if (colegas.size > MAX_COLEGAS) {
    // Os "off" saem primeiro, depois os mais quietos.
    const ordem = [...colegas.values()].sort((a, b) => Number(b.off ?? false) - Number(a.off ?? false) || a.visto - b.visto)
    for (const c of ordem.slice(0, colegas.size - MAX_COLEGAS)) colegas.delete(c.id)
  }
}

/** Aula que o professor está transmitindo numa sala. Só leva o número: o título vem das aulas do próprio aluno. */
export interface AulaAoVivo {
  aulaId: number
  sala: string
  visto: number
}

/** A transmissão some se o professor ficar 15 s sem mandar o sinal. */
export const AULA_SUMIU_APOS_MS = 15000

export function lerAula(bruto: unknown, agora: number): AulaAoVivo | null {
  if (!bruto || typeof bruto !== 'object') return null
  const m = bruto as Record<string, unknown>
  if (typeof m.aulaId !== 'number' || !Number.isInteger(m.aulaId) || m.aulaId <= 0) return null
  if (typeof m.sala !== 'string' || !/^[a-z0-9-]{1,20}$/.test(m.sala)) return null
  return { aulaId: m.aulaId, sala: m.sala, visto: agora }
}

export interface MinhaPosicao {
  id: string
  apelido: string
  cores: CoresMini
  andar: Andar
  x: number
  y: number
  direcao: Direcao
  quadro: Quadro
  sentado: boolean
  /** Só o professor: marcou "Ocupado". */
  ocupado?: boolean
}

// -----------------------------------------------------------------------------
// Convites do professor ("Jogar comigo" e "Venha até aqui") e respostas
// -----------------------------------------------------------------------------

/** Quanto tempo o convite fica na tela do aluno. */
export const CONVITE_DURA_MS = 120_000

export type Convite =
  | { id: string; para: string; de: string; nome: string; tipo: 'jogar'; jogo: JogoDoConvite; partida: string; visto: number }
  | { id: string; para: string; de: string; nome: string; tipo: 'vir'; andar: Andar; x: number; y: number; visto: number }

export type JogoDoConvite = 'xadrez' | 'futebol'

/** Convite antes de sair (sem a hora de chegada). */
export type NovoConvite = { [K in Convite['tipo']]: Omit<Extract<Convite, { tipo: K }>, 'visto'> }[Convite['tipo']]

export interface RespostaAoConvite {
  convite: string
  de: string
  apelido: string
  aceitou: boolean
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

/** Convite que chegou pelo canal do professor; null se não for para mim ou não parecer válido. */
export function lerConvite(bruto: unknown, meuId: string, agora: number): Convite | null {
  if (!bruto || typeof bruto !== 'object') return null
  const m = bruto as Record<string, unknown>
  if (m.para !== meuId) return null
  if (typeof m.id !== 'string' || !UUID.test(m.id)) return null
  if (typeof m.de !== 'string' || m.de.length > 64) return null
  const nome = typeof m.nome === 'string' && m.nome ? m.nome.slice(0, 40) : 'Professor'
  if (m.tipo === 'jogar') {
    if (m.jogo !== 'xadrez' && m.jogo !== 'futebol') return null
    if (typeof m.partida !== 'string' || !UUID.test(m.partida)) return null
    return { id: m.id, para: meuId, de: m.de, nome, tipo: 'jogar', jogo: m.jogo, partida: m.partida, visto: agora }
  }
  if (m.tipo === 'vir') {
    if (m.andar !== 'terreo' && m.andar !== 'superior') return null
    if (typeof m.x !== 'number' || typeof m.y !== 'number' || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return null
    return { id: m.id, para: meuId, de: m.de, nome, tipo: 'vir', andar: m.andar, x: Math.max(0, Math.min(2000, m.x)), y: Math.max(0, Math.min(2000, m.y)), visto: agora }
  }
  return null
}

/** Resposta de um aluno a um convite meu (só o professor usa); null se não for para mim. */
export function lerResposta(bruto: unknown, meuId: string): RespostaAoConvite | null {
  if (!bruto || typeof bruto !== 'object') return null
  const m = bruto as Record<string, unknown>
  if (m.para !== meuId) return null
  if (typeof m.convite !== 'string' || !UUID.test(m.convite)) return null
  if (typeof m.de !== 'string' || m.de.length > 64) return null
  if (typeof m.aceitou !== 'boolean') return null
  return { convite: m.convite, de: m.de, apelido: typeof m.apelido === 'string' && m.apelido ? apelidoDeAluno(m.apelido.slice(0, 40)) : 'Astronauta', aceitou: m.aceitou }
}

export interface CanalDaEscola {
  /** Enquanto anda: posição por Broadcast. */
  enviar: (p: MinhaPosicao) => void
  /** Parou ou sentou: atualiza a Presença (no máximo uma vez por segundo). */
  parar: (p: MinhaPosicao) => void
  /** Professor: sinal da aula ao vivo (repetir a cada poucos segundos). */
  enviarAula: (aulaId: number, sala: string) => void
  /** Professor: convida um aluno. */
  convidar: (c: NovoConvite) => void
  /** Aluno: responde a um convite do professor. */
  responder: (paraProfessor: string, r: RespostaAoConvite) => void
  fechar: () => void
}

export interface OuvintesDaEscola {
  aoReceber: (c: Colega) => void
  aoReceberAula?: (a: AulaAoVivo) => void
  aoSair?: (id: string) => void
  /** Aluno: o professor me convidou. */
  aoConvite?: (c: Convite) => void
  /** Professor: um aluno respondeu. */
  aoResposta?: (r: RespostaAoConvite) => void
}

type Canal = ReturnType<ReturnType<typeof supabase>['channel']>

/**
 * Entra nos canais da escola. `falar` false: só escuta (Modo Ninja entra invisível).
 * `souProfessor`: o professor fala pelo canal "professor" (onde só ele escreve),
 * para os alunos verem o selo; os alunos falam pelo canal "escola".
 * A aula ao vivo só é aceita quando vem do canal do professor.
 */
export function entrarNaEscola(
  meuId: string,
  ouvintes: OuvintesDaEscola,
  falar: boolean,
  souProfessor = false): CanalDaEscola {
  const { aoReceber, aoReceberAula = () => {}, aoSair = () => {}, aoConvite = () => {}, aoResposta = () => {} } = ouvintes
  const cliente = supabase()
  // Contas que falaram pelo canal do professor: nos canais abertos, mensagens com esse id são cópias e ficam de fora.
  const doProfessor = new Set<string>()
  void idsDosProfessores().then((ids) => {
    for (const id of ids) doProfessor.add(id)
  })
  const prontos = new Map<Canal, boolean>()

  function ligar(topico: string, ehDoProfessor: boolean): Canal {
    const canal = cliente.channel(topico, {
      config: { private: true, broadcast: { self: false }, presence: { key: meuId } },
    })
    const aceitar = (bruto: unknown, agora: number, presente: boolean) => {
      const c = lerColega(bruto, agora, ehDoProfessor)
      if (!c || c.id === meuId) return null
      if (ehDoProfessor) doProfessor.add(c.id)
      else if (doProfessor.has(c.id)) return null
      return presente ? { ...c, presente: true } : c
    }
    canal.on('broadcast', { event: 'pos' }, ({ payload }) => {
      const c = aceitar(payload, performance.now(), false)
      if (c) aoReceber(c)
    })
    if (ehDoProfessor) {
      canal.on('broadcast', { event: 'aula' }, ({ payload }) => {
        const a = lerAula(payload, performance.now())
        if (a) aoReceberAula(a)
      })
      canal.on('broadcast', { event: 'convite' }, ({ payload }) => {
        const c = lerConvite(payload, meuId, performance.now())
        if (c) aoConvite(c)
      })
    } else if (souProfessor) {
      canal.on('broadcast', { event: 'resposta' }, ({ payload }) => {
        const r = lerResposta(payload, meuId)
        if (r) aoResposta(r)
      })
    }
    // Presença: quem está parado (e a lista completa para quem acabou de entrar).
    // Só repassa o que mudou: assim um colega andando não volta para o ponto antigo da Presença.
    const naPresenca = new Map<string, string>()
    canal.on('presence', { event: 'sync' }, () => {
      const agora = performance.now()
      for (const [chave, lista] of Object.entries(canal.presenceState())) {
        const ultimo = lista[lista.length - 1]
        const texto = JSON.stringify(ultimo)
        if (chave === meuId || naPresenca.get(chave) === texto) continue
        const c = aceitar(ultimo, agora, true)
        if (c && c.id === chave) {
          naPresenca.set(chave, texto)
          aoReceber(c)
        }
      }
    })
    canal.on('presence', { event: 'leave' }, ({ key }) => {
      if (typeof key !== 'string' || key === meuId) return
      if (!ehDoProfessor && doProfessor.has(key)) return
      naPresenca.delete(key)
      aoSair(key)
    })
    canal.subscribe((estado) => {
      prontos.set(canal, estado === 'SUBSCRIBED')
      if (estado === 'SUBSCRIBED' && canal === fala) marcar()
    })
    return canal
  }

  const escola = ligar('escola', false)
  const professor = ligar(TOPICO_DO_PROFESSOR, true)
  const fala = souProfessor ? professor : escola
  const pronto = () => prontos.get(fala) === true

  let parado: MinhaPosicao | null = null
  let ultimoTrack = 0
  let espera = 0
  function marcar() {
    espera = 0
    if (!falar || !pronto() || !parado) return
    ultimoTrack = performance.now()
    void fala.track({ ...parado })
  }
  return {
    enviar: (p) => {
      if (!falar || !pronto()) return
      void fala.send({ type: 'broadcast', event: 'pos', payload: p })
    },
    parar: (p) => {
      if (!falar) return
      parado = p
      if (!pronto()) return
      // Também manda o ponto final por Broadcast, para o boneco parar no lugar certo.
      void fala.send({ type: 'broadcast', event: 'pos', payload: p })
      const falta = 1000 - (performance.now() - ultimoTrack)
      if (falta <= 0) marcar()
      else if (!espera) espera = window.setTimeout(marcar, falta)
    },
    enviarAula: (aulaId, sala) => {
      // Só o canal do professor leva a aula ao vivo.
      if (!souProfessor || prontos.get(professor) !== true) return
      void professor.send({ type: 'broadcast', event: 'aula', payload: { aulaId, sala } })
    },
    convidar: (c) => {
      if (!souProfessor || prontos.get(professor) !== true) return
      void professor.send({ type: 'broadcast', event: 'convite', payload: c })
    },
    responder: (paraProfessor, r) => {
      if (prontos.get(escola) !== true) return
      void escola.send({ type: 'broadcast', event: 'resposta', payload: { ...r, para: paraProfessor } })
    },
    fechar: () => {
      if (espera) window.clearTimeout(espera)
      void cliente.removeChannel(escola)
      void cliente.removeChannel(professor)
    },
  }
}

// -----------------------------------------------------------------------------
// Último lugar na escola (banco): voltar de onde parou e ver os colegas "off".
// -----------------------------------------------------------------------------

export interface LugarSalvo {
  andar: Andar
  x: number
  y: number
  direcao: Direcao
  sentado: boolean
}

function lerLugar(l: { andar: string; x: number; y: number; direcao: string; sentado: boolean }): LugarSalvo | null {
  if (l.andar !== 'terreo' && l.andar !== 'superior') return null
  if (!DIRECOES.includes(l.direcao)) return null
  return { andar: l.andar, x: l.x, y: l.y, direcao: l.direcao as Direcao, sentado: l.sentado }
}

export async function meuLugarNaEscola(): Promise<LugarSalvo | null> {
  const { data, error } = await supabase().rpc('meu_lugar_escola')
  if (error) throw error
  const l = data?.[0]
  return l ? lerLugar(l) : null
}

export async function salvarLugarNaEscola(l: LugarSalvo): Promise<void> {
  const { error } = await supabase().rpc('salvar_lugar_escola', {
    p_andar: l.andar,
    p_x: Math.round(Math.max(0, Math.min(928, l.x))),
    p_y: Math.round(Math.max(0, Math.min(784, l.y))),
    p_direcao: l.direcao,
    p_sentado: l.sentado,
  })
  if (error) throw error
}

export interface ColegaOff {
  id: string
  apelido: string
  escolhas: unknown
  lugar: LugarSalvo
}

export async function colegasOffNaEscola(): Promise<ColegaOff[]> {
  const { data, error } = await supabase().rpc('colegas_off_escola')
  if (error) throw error
  const lista: ColegaOff[] = []
  for (const c of data ?? []) {
    const lugar = lerLugar(c)
    if (lugar) lista.push({ id: c.id, apelido: c.apelido, escolhas: c.escolhas, lugar })
  }
  return lista
}
