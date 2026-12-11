// Chat geral da escola virtual. O banco confere e grava cada mensagem e a envia
// pelo canal "escola" do Realtime; o navegador nunca manda texto direto aos colegas.

import { supabase } from './supabase'

export interface MensagemDoChat {
  id: number
  autorId: string
  /** Apelido sorteado; nunca o nome real. */
  apelido: string
  texto: string
  criadaEm: string
  minha: boolean
  /** Só o professor recebe o nome de quem escreveu. */
  nome: string | null
  denuncias: number | null
}

export const MAX_CARACTERES = 200
/** Quantas mensagens a tela guarda (o banco também guarda só as últimas 50). */
export const MAX_MENSAGENS = 50
/** Tempo do balão sobre a cabeça. */
export const BALAO_MS = 6000

/** Lê uma mensagem que chegou pelo canal; devolve null se não parecer válida. */
export function lerMensagem(bruto: unknown, meuId: string | undefined): MensagemDoChat | null {
  if (!bruto || typeof bruto !== 'object') return null
  const m = bruto as Record<string, unknown>
  if (typeof m.id !== 'number' || !Number.isInteger(m.id)) return null
  if (typeof m.autor !== 'string' || m.autor.length > 64) return null
  if (typeof m.texto !== 'string' || m.texto.length === 0 || m.texto.length > MAX_CARACTERES) return null
  return {
    id: m.id,
    autorId: m.autor,
    apelido: typeof m.apelido === 'string' ? m.apelido.slice(0, 40) : 'Astronauta',
    texto: m.texto,
    criadaEm: typeof m.criada_em === 'string' ? m.criada_em : new Date().toISOString(),
    minha: m.autor === meuId,
    nome: null,
    denuncias: null,
  }
}

/** Junta uma mensagem nova à lista (sem repetir) e mantém só as últimas. */
export function juntarMensagem(lista: MensagemDoChat[], nova: MensagemDoChat): MensagemDoChat[] {
  if (lista.some((m) => m.id === nova.id)) return lista
  return [...lista, nova].sort((a, b) => a.id - b.id).slice(-MAX_MENSAGENS)
}

/** Quebra o texto do balão em até 3 linhas curtas. */
export function linhasDoBalao(texto: string, porLinha = 22, maxLinhas = 3): string[] {
  const linhas: string[] = []
  let atual = ''
  for (const palavra of texto.split(/\s+/).filter(Boolean)) {
    const pedaco = palavra.length > porLinha ? `${palavra.slice(0, porLinha - 1)}…` : palavra
    if (!atual) atual = pedaco
    else if (atual.length + 1 + pedaco.length <= porLinha) atual += ` ${pedaco}`
    else {
      linhas.push(atual)
      atual = pedaco
    }
  }
  if (atual) linhas.push(atual)
  if (linhas.length > maxLinhas) {
    const cortadas = linhas.slice(0, maxLinhas)
    cortadas[maxLinhas - 1] = `${(cortadas[maxLinhas - 1] ?? '').slice(0, porLinha - 1)}…`
    return cortadas
  }
  return linhas
}

// -----------------------------------------------------------------------------
// Silenciar só para mim (fica no próprio aparelho)
// -----------------------------------------------------------------------------
const CHAVE_SILENCIADOS = 'orbita-chat-silenciados'

export function silenciadosPorMim(): Set<string> {
  try {
    const lista: unknown = JSON.parse(localStorage.getItem(CHAVE_SILENCIADOS) ?? '[]')
    return new Set(Array.isArray(lista) ? lista.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

export function alternarSilenciadoPorMim(autorId: string): Set<string> {
  const atual = silenciadosPorMim()
  if (atual.has(autorId)) atual.delete(autorId)
  else atual.add(autorId)
  try {
    localStorage.setItem(CHAVE_SILENCIADOS, JSON.stringify([...atual]))
  } catch {
    // sem armazenamento: vale só até recarregar
  }
  return atual
}

// -----------------------------------------------------------------------------
// Banco
// -----------------------------------------------------------------------------
export async function carregarChat(): Promise<MensagemDoChat[]> {
  const { data, error } = await supabase().rpc('chat_escola')
  if (error) throw error
  return (data ?? [])
    .map((m) => ({
      id: m.id,
      autorId: m.autor_id,
      apelido: m.apelido,
      texto: m.texto,
      criadaEm: m.criada_em,
      minha: m.minha,
      nome: m.nome,
      denuncias: m.denuncias,
    }))
    .sort((a, b) => a.id - b.id)
}

export interface EstadoDoChat {
  ligado: boolean
  silenciadoAte: string | null
}

export async function estadoDoChat(): Promise<EstadoDoChat> {
  const { data, error } = await supabase().rpc('estado_chat_escola')
  if (error) throw error
  const e = data?.[0]
  return { ligado: e?.ligado ?? false, silenciadoAte: e?.silenciado_ate ?? null }
}

export async function enviarMensagem(texto: string): Promise<number> {
  const { data, error } = await supabase().rpc('enviar_mensagem_escola', { p_texto: texto })
  if (error) throw error
  return data
}

export async function denunciarMensagem(id: number): Promise<void> {
  const { error } = await supabase().rpc('denunciar_mensagem_escola', { p_mensagem_id: id })
  if (error) throw error
}

export async function apagarMensagem(id: number): Promise<void> {
  const { error } = await supabase().rpc('apagar_mensagem_escola', { p_mensagem_id: id })
  if (error) throw error
}

/** Professor: silencia um aluno por alguns minutos (0 tira o silêncio). */
export async function silenciarNoChat(perfilId: string, minutos: number): Promise<void> {
  const { error } = await supabase().rpc('silenciar_no_chat', { p_perfil_id: perfilId, p_minutos: minutos })
  if (error) throw error
}

export async function ligarChat(ligado: boolean): Promise<void> {
  const { error } = await supabase().rpc('ligar_chat_escola', { p_ligado: ligado })
  if (error) throw error
}

// -----------------------------------------------------------------------------
// Canal só de escuta "escola-chat": só o banco publica nele (os alunos não têm
// permissão de enviar), então nada passa sem a conferência do servidor.
// -----------------------------------------------------------------------------
export interface OuvintesDoChat {
  mensagem: (bruto: unknown) => void
  apagar: (id: number) => void
  estado: (ligado: boolean) => void
}

export function ouvirChatDaEscola(ouvintes: OuvintesDoChat): () => void {
  const cliente = supabase()
  const canal = cliente.channel('escola-chat', { config: { private: true } })
  canal.on('broadcast', { event: 'chat' }, ({ payload }) => ouvintes.mensagem(payload))
  canal.on('broadcast', { event: 'chat-apagar' }, ({ payload }) => {
    const id = (payload as { id?: unknown } | undefined)?.id
    if (typeof id === 'number') ouvintes.apagar(id)
  })
  canal.on('broadcast', { event: 'chat-estado' }, ({ payload }) => {
    const ligado = (payload as { ligado?: unknown } | undefined)?.ligado
    if (typeof ligado === 'boolean') ouvintes.estado(ligado)
  })
  canal.subscribe()
  return () => {
    void cliente.removeChannel(canal)
  }
}
