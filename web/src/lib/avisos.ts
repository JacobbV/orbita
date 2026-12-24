import { supabase } from './supabase'

// Sininho do aluno: recados do professor, avisos para a turma e respostas
// aos recados da COPED. E o lado do professor: escrever para um aluno ou
// para a turma. O banco confere tudo; o que o professor manda fica
// registrado (sem editar nem apagar).

export const MAX_RECADO_DO_PROFESSOR = 600
/** De quanto em quanto tempo o sininho confere se chegou algo. */
export const CONFERIR_A_CADA_MS = 60_000

export type TipoDeAviso = 'recado' | 'turma' | 'resposta'

export interface AvisoDoSininho {
  tipo: TipoDeAviso
  id: number
  texto: string
  /** Turma do aviso, ou o recado do aluno que foi respondido. */
  contexto: string | null
  de: string | null
  criadoEm: string
  lido: boolean
}

export interface Destino {
  tipo: 'aluno' | 'turma'
  id: string
  rotulo: string
  detalhe: string
  /** Ids das turmas: a própria, no caso da turma; as do aluno, no caso do aluno. */
  turmas: string[]
}

export interface Enviado {
  envio: string
  turma: string | null
  alunoNome: string | null
  alunoApelido: string | null
  texto: string
  criadoEm: string
  total: number
  lidas: number
}

const TIPOS: readonly TipoDeAviso[] = ['recado', 'turma', 'resposta']

export function naoLidos(avisos: readonly AvisoDoSininho[]): number {
  return avisos.filter((a) => !a.lido).length
}

/** Título curto de cada aviso, do jeito que o aluno lê no sininho. */
export function tituloDoAviso(a: AvisoDoSininho): string {
  const quem = a.de ?? 'O professor'
  if (a.tipo === 'turma') return `${quem} · aviso para a turma ${a.contexto ?? ''}`.trim()
  if (a.tipo === 'resposta') return 'O professor respondeu o seu recado'
  return `${quem} · recado para você`
}

export async function meusAvisos(): Promise<AvisoDoSininho[]> {
  const { data, error } = await supabase().rpc('meus_avisos')
  if (error) throw error
  return (data ?? [])
    .filter((a) => (TIPOS as readonly string[]).includes(a.tipo))
    .map((a) => ({
      tipo: a.tipo as TipoDeAviso,
      id: a.id,
      texto: a.texto,
      contexto: a.contexto ?? null,
      de: a.de ?? null,
      criadoEm: a.criado_em,
      lido: a.lido,
    }))
}

export async function marcarAvisosLidos(): Promise<void> {
  const { error } = await supabase().rpc('marcar_avisos_lidos')
  if (error) throw error
}

/** Confere o recado do professor antes de mandar; devolve o aviso ou null. */
export function problemaNoRecadoDoProfessor(destino: string, texto: string): string | null {
  if (!destino) return 'Escolha para quem vai o recado.'
  const limpo = texto.trim()
  if (!limpo) return 'Escreva o recado antes de enviar.'
  if (limpo.length > MAX_RECADO_DO_PROFESSOR) return `O recado pode ter no máximo ${MAX_RECADO_DO_PROFESSOR} letras.`
  return null
}

export async function destinosDosRecados(): Promise<Destino[]> {
  const { data, error } = await supabase().rpc('destinos_dos_recados')
  if (error) throw error
  return (data ?? [])
    .filter((d) => d.tipo === 'aluno' || d.tipo === 'turma')
    .map((d) => ({ tipo: d.tipo as Destino['tipo'], id: d.id, rotulo: d.rotulo, detalhe: d.detalhe, turmas: d.turmas ?? [] }))
}

/** Manda para um aluno ou para a turma; devolve para quantos alunos foi. */
export async function mandarRecadoDoProfessor(destino: Destino, texto: string): Promise<number> {
  if (destino.tipo === 'turma') {
    const { data, error } = await supabase().rpc('mandar_aviso_a_turma', { p_turma: Number(destino.id), p_texto: texto.trim() })
    if (error) throw error
    return data ?? 0
  }
  const { error } = await supabase().rpc('mandar_recado_ao_aluno', { p_aluno: destino.id, p_texto: texto.trim() })
  if (error) throw error
  return 1
}

export async function recadosEnviados(): Promise<Enviado[]> {
  const { data, error } = await supabase().rpc('recados_enviados_pelo_professor')
  if (error) throw error
  return (data ?? []).map((e) => ({
    envio: e.envio,
    turma: e.turma ?? null,
    alunoNome: e.aluno_nome ?? null,
    alunoApelido: e.aluno_apelido ?? null,
    texto: e.texto,
    criadoEm: e.criado_em,
    total: e.total,
    lidas: e.lidas,
  }))
}

/** Se o aluno quer o resumo diário por e-mail (começa ligado). */
export async function lerAvisosPorEmail(): Promise<boolean> {
  const { data, error } = await supabase().rpc('avisos_por_email')
  if (error) throw error
  return Boolean(data)
}

export async function mudarAvisosPorEmail(ligado: boolean): Promise<void> {
  const { error } = await supabase().rpc('mudar_avisos_por_email', { p_ligado: ligado })
  if (error) throw error
}
