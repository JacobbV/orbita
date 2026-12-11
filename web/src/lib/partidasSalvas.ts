import { supabase } from './supabase'
import type { FaseExtra, JogoId, NivelDoJogo } from './jogos'

// -----------------------------------------------------------------------------
// Salvar e jogar depois
// -----------------------------------------------------------------------------
// Cada jogo devolve o seu "estado salvo" (um objeto simples, sem dado pessoal).
// O aluno guarda no banco, para continuar em qualquer aparelho, e também no
// navegador, para não perder nada se a internet cair. O professor e o Modo
// Ninja guardam só no navegador. A partida some quando termina ou depois de
// 30 dias parada.

export const JOGOS_QUE_SALVAM = ['xadrez', 'forca', 'caca-palavras', 'memoria', 'castelo', 'caca-bugs'] as const satisfies readonly JogoId[]

export function jogoSalva(jogo: JogoId): boolean {
  return (JOGOS_QUE_SALVAM as readonly JogoId[]).includes(jogo)
}

export const DIAS_PARA_VENCER = 30
const MS_POR_DIA = 24 * 60 * 60 * 1000
/** Espera entre uma jogada e a gravação no banco, para não gravar a cada letra. */
export const ESPERA_DO_BANCO = 2000

export type EstadoSalvo = Record<string, unknown>

export interface Vaga {
  jogo: JogoId
  nivel: NivelDoJogo
  fase?: FaseExtra | undefined
}

export interface PartidaSalva extends Vaga {
  estado: EstadoSalvo
  /** Data e hora da última gravação (ISO). */
  atualizadoEm: string
}

/** Onde as partidas desta conta ficam: banco só para aluno fora do Modo Ninja. */
export interface Guarda {
  perfilId: string
  modo: 'aluno' | 'professor' | 'ninja'
}

export const usaBanco = (g: Guarda) => g.modo === 'aluno'

export function chaveDaVaga(v: Vaga): string {
  return `${v.jogo}|${v.nivel}|${v.fase ?? ''}`
}

const chaveLocal = (g: Guarda) => `orbita:partidas:${g.modo}:${g.perfilId}`

type Local = Record<string, { estado: EstadoSalvo; atualizadoEm: string }>

function lerLocal(g: Guarda): Local {
  try {
    const bruto = localStorage.getItem(chaveLocal(g))
    const dados: unknown = bruto ? JSON.parse(bruto) : {}
    return dados && typeof dados === 'object' && !Array.isArray(dados) ? (dados as Local) : {}
  } catch {
    return {}
  }
}

function gravarLocal(g: Guarda, dados: Local) {
  try {
    if (Object.keys(dados).length === 0) localStorage.removeItem(chaveLocal(g))
    else localStorage.setItem(chaveLocal(g), JSON.stringify(dados))
  } catch {
    // Sem armazenamento (aba anônima ou cheio): segue só com o banco.
  }
}

function vagaDaChave(chave: string): Vaga | null {
  const [jogo, nivel, fase] = chave.split('|')
  if (!jogo || !jogoSalva(jogo as JogoId)) return null
  if (nivel !== 'facil' && nivel !== 'medio' && nivel !== 'dificil') return null
  const f = fase === 'gelo' || fase === 'selva' ? fase : undefined
  return { jogo: jogo as JogoId, nivel, ...(f ? { fase: f } : {}) }
}

export function venceu(atualizadoEm: string, agora: number = Date.now()): boolean {
  const t = Date.parse(atualizadoEm)
  return !Number.isFinite(t) || agora - t > DIAS_PARA_VENCER * MS_POR_DIA
}

/** Junta as partidas do banco e do navegador; na mesma vaga, fica a mais recente. */
export function juntarPartidas(banco: PartidaSalva[], local: PartidaSalva[], agora: number = Date.now()): PartidaSalva[] {
  const mapa = new Map<string, PartidaSalva>()
  for (const p of [...banco, ...local]) {
    if (venceu(p.atualizadoEm, agora)) continue
    const k = chaveDaVaga(p)
    const ja = mapa.get(k)
    if (!ja || Date.parse(p.atualizadoEm) > Date.parse(ja.atualizadoEm)) mapa.set(k, p)
  }
  return [...mapa.values()]
}

function partidasLocais(g: Guarda): PartidaSalva[] {
  const dados = lerLocal(g)
  const lista: PartidaSalva[] = []
  for (const [k, v] of Object.entries(dados)) {
    const vaga = vagaDaChave(k)
    if (vaga && v && typeof v.estado === 'object' && typeof v.atualizadoEm === 'string') lista.push({ ...vaga, estado: v.estado, atualizadoEm: v.atualizadoEm })
  }
  return lista
}

/** Todas as partidas salvas desta conta. Se o banco falhar, mostra as do navegador. */
export async function carregarPartidasSalvas(g: Guarda): Promise<PartidaSalva[]> {
  const local = partidasLocais(g)
  if (!usaBanco(g)) return juntarPartidas([], local)
  try {
    const { data, error } = await supabase().from('partidas_salvas').select('jogo, nivel, fase, estado, atualizado_em')
    if (error) throw error
    const banco: PartidaSalva[] = []
    for (const l of data) {
      const vaga = vagaDaChave(`${l.jogo}|${l.nivel}|${l.fase}`)
      if (vaga && l.estado && typeof l.estado === 'object' && !Array.isArray(l.estado)) banco.push({ ...vaga, estado: l.estado as EstadoSalvo, atualizadoEm: l.atualizado_em })
    }
    return juntarPartidas(banco, local)
  } catch {
    return juntarPartidas([], local)
  }
}

export function salvarLocal(g: Guarda, v: Vaga, estado: EstadoSalvo, agora: Date = new Date()) {
  const dados = lerLocal(g)
  dados[chaveDaVaga(v)] = { estado, atualizadoEm: agora.toISOString() }
  gravarLocal(g, dados)
}

export function apagarLocal(g: Guarda, v: Vaga) {
  const dados = lerLocal(g)
  delete dados[chaveDaVaga(v)]
  gravarLocal(g, dados)
}

export async function salvarNoBanco(v: Vaga, estado: EstadoSalvo): Promise<void> {
  const { error } = await supabase().rpc('salvar_partida', { p_jogo: v.jogo, p_nivel: v.nivel, p_fase: v.fase ?? '', p_estado: estado as never })
  if (error) throw error
}

export async function apagarNoBanco(v: Vaga): Promise<void> {
  const { error } = await supabase().from('partidas_salvas').delete().eq('jogo', v.jogo).eq('nivel', v.nivel).eq('fase', v.fase ?? '')
  if (error) throw error
}

/** Apaga a partida da vaga (fim da partida ou "Começar nova"). */
export async function apagarPartida(g: Guarda, v: Vaga): Promise<void> {
  apagarLocal(g, v)
  if (usaBanco(g)) await apagarNoBanco(v).catch(() => {})
}

export interface Guardador {
  /** O jogo mudou: grava no navegador na hora e no banco logo depois. */
  mudar(estado: EstadoSalvo): void
  /** Grava no banco já (ao sair da página ou do jogo). */
  descarregar(): void
  /** A partida acabou: para de gravar e apaga a partida salva. */
  encerrar(): Promise<void>
}

/** Cuida da gravação de uma partida em andamento. */
export function criarGuardador(g: Guarda, v: Vaga, espera: number = ESPERA_DO_BANCO): Guardador {
  let pendente: EstadoSalvo | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let emVoo: Promise<void> = Promise.resolve()
  let encerrado = false

  const enviar = () => {
    clearTimeout(timer)
    timer = undefined
    if (!pendente || encerrado || !usaBanco(g)) return
    const estado = pendente
    pendente = null
    emVoo = emVoo.then(() => salvarNoBanco(v, estado)).catch(() => {
      // Sem internet: fica a cópia do navegador, que entra na próxima vez.
    })
  }

  return {
    mudar(estado) {
      if (encerrado) return
      salvarLocal(g, v, estado)
      if (!usaBanco(g)) return
      pendente = estado
      clearTimeout(timer)
      timer = setTimeout(enviar, espera)
    },
    descarregar: enviar,
    async encerrar() {
      encerrado = true
      clearTimeout(timer)
      pendente = null
      await emVoo
      await apagarPartida(g, v)
    },
  }
}

/** "agora há pouco", "há 5 min", "há 3 h", "ontem", "há 4 dias". */
export function textoDeQuando(atualizadoEm: string, agora: number = Date.now()): string {
  const min = Math.floor((agora - Date.parse(atualizadoEm)) / 60000)
  if (!Number.isFinite(min) || min < 1) return 'agora há pouco'
  if (min < 60) return `há ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.floor(h / 24)
  return d === 1 ? 'ontem' : `há ${d} dias`
}
