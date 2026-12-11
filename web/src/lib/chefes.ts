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
