import { supabase } from './supabase'

// Apostila em PDF de cada unidade (bucket privado "apostilas"). O banco só
// entrega a linha e o arquivo a quem vê alguma aula da unidade; o professor
// envia e troca pelo painel.

export const BUCKET_APOSTILAS = 'apostilas'
export const TAMANHO_MAXIMO_APOSTILA = 25 * 1024 * 1024

const ROMANOS: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 }

/** "DAW_Unidade_IV_Aulas.pdf" → { sigla: 'DAW', unidade: 4 }. Aceita também "ALG_Unidade_2.pdf". */
export function lerNomeDaApostila(nome: string): { sigla: string; unidade: number } | null {
  const m = /^([A-Za-z]+)[_ -]+Unidade[_ -]+([IVXivx]+|\d{1,2})(?:[_ .-]|$)/i.exec(nome)
  if (!m?.[1] || !m[2]) return null
  const bruto = m[2].toUpperCase()
  const unidade = /^\d+$/.test(bruto) ? Number(bruto) : ROMANOS[bruto]
  return unidade ? { sigla: m[1].toUpperCase(), unidade } : null
}

export function validarApostila(arquivo: File): string | null {
  if (!/\.pdf$/i.test(arquivo.name)) return 'A apostila precisa ser um arquivo .pdf.'
  if (arquivo.size === 0) return 'O arquivo está vazio.'
  if (arquivo.size > TAMANHO_MAXIMO_APOSTILA) return 'O PDF passa de 25 MB.'
  return null
}

/** Caminho da apostila da unidade, ou null se não há (ou se ainda não pode ver). */
export async function caminhoDaApostila(unidadeId: number): Promise<string | null> {
  const { data, error } = await supabase()
    .from('apostilas_unidade')
    .select('caminho_storage')
    .eq('unidade_id', unidadeId)
    .maybeSingle()
  if (error) throw error
  return data?.caminho_storage ?? null
}

export async function baixarApostila(caminho: string): Promise<ArrayBuffer> {
  const { data, error } = await supabase().storage.from(BUCKET_APOSTILAS).download(caminho)
  if (error || !data) throw new Error('Não foi possível carregar a apostila.')
  return data.arrayBuffer()
}

/** Unidades que já têm apostila (painel do professor). */
export async function unidadesComApostila(unidadeIds: number[]): Promise<Set<number>> {
  if (unidadeIds.length === 0) return new Set()
  const { data, error } = await supabase().from('apostilas_unidade').select('unidade_id').in('unidade_id', unidadeIds)
  if (error) throw error
  return new Set(data.map((l) => l.unidade_id))
}

export async function enviarApostilaDaUnidade(unidadeId: number, arquivo: File): Promise<void> {
  const problema = validarApostila(arquivo)
  if (problema) throw new Error(problema)
  const caminho = `unidades/${unidadeId}/apostila-${Date.now()}.pdf`
  const armazenamento = supabase().storage.from(BUCKET_APOSTILAS)
  const { error: erroEnvio } = await armazenamento.upload(caminho, arquivo, { contentType: 'application/pdf', upsert: false })
  if (erroEnvio) throw erroEnvio
  const anterior = await caminhoDaApostila(unidadeId)
  const { error } = await supabase()
    .from('apostilas_unidade')
    .upsert({ unidade_id: unidadeId, caminho_storage: caminho, atualizada_em: new Date().toISOString() })
  if (error) {
    await armazenamento.remove([caminho])
    throw error
  }
  if (anterior) await armazenamento.remove([anterior])
}

export async function removerApostilaDaUnidade(unidadeId: number): Promise<void> {
  const anterior = await caminhoDaApostila(unidadeId)
  const { error } = await supabase().from('apostilas_unidade').delete().eq('unidade_id', unidadeId)
  if (error) throw error
  if (anterior) await supabase().storage.from(BUCKET_APOSTILAS).remove([anterior])
}
