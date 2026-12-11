import { supabase } from './supabase'

// Chefe da unidade: o desafio final de cada unidade. O professor dá o nome,
// escolhe o exercício do desafio e liga o chefe por turma. O banco confere
// tudo (funções salvar_chefe, liberar_chefe e chefes_do_painel).

export interface ChefeDoPainel {
  unidadeId: number
  id: number
  nome: string
  exercicioId: number | null
  exercicioTitulo: string | null
  aulaNumero: number | null
  aulaLiberada: boolean
  liberado: boolean
  derrotados: number
}

export interface ExercicioDaUnidade {
  id: number
  titulo: string
  aulaNumero: number
}

/** Nomes do protótipo para Algoritmos e sugestões provisórias para as outras disciplinas. */
const SUGESTOES: Record<string, string[]> = {
  ALG: ['Bugzilla', 'Hidra do If', 'Verme do Loop Infinito', 'Colosso de Matrizes'],
  WEB: ['Tag Sem Fecho', 'Monstro da Cascata', 'Fantasma do DOM', 'Kraken Assíncrono'],
}

export function sugestaoDeNome(sigla: string, numeroDaUnidade: number): string {
  return SUGESTOES[sigla]?.[numeroDaUnidade - 1] ?? ''
}

export function validarNomeDoChefe(nome: string): string | null {
  const limpo = nome.trim()
  if (limpo.length < 2 || limpo.length > 40) return 'O nome do chefe precisa ter de 2 a 40 letras.'
  return null
}

interface LinhaDoPainel {
  unidade_id: number
  chefe_id: number
  nome: string
  exercicio_id: number | null
  exercicio_titulo: string | null
  aula_numero: number | null
  aula_liberada: boolean
  liberado: boolean
  derrotados: number
}

/** Chefes das unidades da disciplina da turma escolhida, por id da unidade. */
export async function carregarChefes(ofertaId: number): Promise<Map<number, ChefeDoPainel>> {
  const { data, error } = await supabase().rpc('chefes_do_painel', { p_turma_disciplina_id: ofertaId })
  if (error) throw error
  const mapa = new Map<number, ChefeDoPainel>()
  for (const l of (data ?? []) as LinhaDoPainel[]) {
    mapa.set(l.unidade_id, {
      unidadeId: l.unidade_id,
      id: l.chefe_id,
      nome: l.nome,
      exercicioId: l.exercicio_id,
      exercicioTitulo: l.exercicio_titulo,
      aulaNumero: l.aula_numero,
      aulaLiberada: l.aula_liberada,
      liberado: l.liberado,
      derrotados: l.derrotados,
    })
  }
  return mapa
}

export async function listarExerciciosDaUnidade(unidadeId: number): Promise<ExercicioDaUnidade[]> {
  const { data, error } = await supabase()
    .from('exercicios')
    .select('id, titulo, ordem, aulas!inner(numero, unidade_id)')
    .eq('aulas.unidade_id', unidadeId)
  if (error) throw error
  const linhas = (data ?? []) as unknown as Array<{ id: number; titulo: string; ordem: number; aulas: { numero: number } }>
  return linhas
    .map((l) => ({ id: l.id, titulo: l.titulo, aulaNumero: l.aulas.numero, ordem: l.ordem }))
    .sort((a, b) => a.aulaNumero - b.aulaNumero || a.ordem - b.ordem || a.id - b.id)
    .map(({ id, titulo, aulaNumero }) => ({ id, titulo, aulaNumero }))
}

export async function salvarChefe(unidadeId: number, nome: string, exercicioId: number | null): Promise<void> {
  const { error } = await supabase().rpc('salvar_chefe', {
    p_unidade_id: unidadeId,
    p_nome: nome.trim(),
    p_exercicio_id: exercicioId,
  })
  if (error) throw error
}

export async function removerChefe(unidadeId: number): Promise<void> {
  const { error } = await supabase().rpc('remover_chefe', { p_unidade_id: unidadeId })
  if (error) throw error
}

export async function liberarChefe(ofertaId: number, chefeId: number, liberar: boolean): Promise<void> {
  const { error } = await supabase().rpc('liberar_chefe', {
    p_turma_disciplina_id: ofertaId,
    p_chefe_id: chefeId,
    p_liberar: liberar,
  })
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Lado do aluno: o chefe no mapa e na tela de luta
// ---------------------------------------------------------------------------

/** Situação da derrota: "retirada" = a reconferência não conferiu. */
export type SituacaoDaDerrota = 'nenhuma' | 'a_confirmar' | 'confirmada' | 'retirada'

export interface ChefeDoAluno {
  id: number
  unidadeId: number
  nome: string
  /** Só vem quando o chefe está ligado na turma (ou no Modo Ninja). */
  exercicioId: number | null
  liberado: boolean
  situacao: SituacaoDaDerrota
}

export const XP_DO_CHEFE = 100

/** O chefe conta como vencido (a confirmar ou confirmado)? */
export function venceu(situacao: SituacaoDaDerrota): boolean {
  return situacao === 'a_confirmar' || situacao === 'confirmada'
}

/** Vida do chefe, de 0 a 1: cada teste certo tira um pedaço. Sem teste rodado, vida cheia. */
export function vidaDoChefe(certos: number | null, total: number): number {
  if (certos === null || total <= 0) return 1
  return Math.max(0, Math.min(1, (total - certos) / total))
}

async function minhasDerrotas(ids: number[]): Promise<Map<number, SituacaoDaDerrota>> {
  const mapa = new Map<number, SituacaoDaDerrota>()
  if (ids.length === 0) return mapa
  // A RLS só devolve as derrotas do próprio aluno.
  const { data, error } = await supabase().from('chefes_derrotados').select('chefe_id, situacao').in('chefe_id', ids)
  if (error) throw error
  for (const d of data ?? []) mapa.set(d.chefe_id, d.situacao as SituacaoDaDerrota)
  return mapa
}

/**
 * Chefes das unidades de uma disciplina para o aluno da turma (oferta).
 * No Modo Ninja (professor), todo chefe com desafio aparece ligado e sem derrota.
 */
export async function chefesDaDisciplina(
  ofertaId: number,
  unidadeIds: number[],
  ninja = false,
): Promise<Map<number, ChefeDoAluno>> {
  const mapa = new Map<number, ChefeDoAluno>()
  if (unidadeIds.length === 0) return mapa
  const { data: chefes, error } = await supabase()
    .from('chefes')
    .select('id, unidade_id, nome, exercicio_id')
    .in('unidade_id', unidadeIds)
  if (error) throw error
  if (!chefes || chefes.length === 0) return mapa
  const ids = chefes.map((c) => c.id)
  let ligados = new Set<number>()
  let derrotas = new Map<number, SituacaoDaDerrota>()
  if (!ninja) {
    const { data: lib, error: erroLib } = await supabase()
      .from('chefes_liberados')
      .select('chefe_id')
      .eq('turma_disciplina_id', ofertaId)
      .in('chefe_id', ids)
    if (erroLib) throw erroLib
    ligados = new Set((lib ?? []).map((l) => l.chefe_id))
    derrotas = await minhasDerrotas(ids)
  }
  for (const c of chefes) {
    const liberado = ninja ? c.exercicio_id !== null : ligados.has(c.id)
    mapa.set(c.unidade_id, {
      id: c.id,
      unidadeId: c.unidade_id,
      nome: c.nome,
      exercicioId: liberado ? c.exercicio_id : null,
      liberado,
      situacao: derrotas.get(c.id) ?? 'nenhuma',
    })
  }
  return mapa
}

/** O chefe cujo desafio é este exercício, se houver (para a tela de luta). */
export async function chefeDoExercicio(exercicioId: number, ninja = false): Promise<{ nome: string; situacao: SituacaoDaDerrota } | null> {
  const { data, error } = await supabase().from('chefes').select('id, nome').eq('exercicio_id', exercicioId).limit(1)
  if (error) throw error
  const chefe = data?.[0]
  if (!chefe) return null
  const situacao = ninja ? 'nenhuma' : ((await minhasDerrotas([chefe.id])).get(chefe.id) ?? 'nenhuma')
  return { nome: chefe.nome, situacao }
}
