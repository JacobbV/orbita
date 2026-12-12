import type { Escolhas } from '../arte/avatar'
import { avatarPadrao, limparEscolhas } from './avatar'
import { supabase } from './supabase'

// Sala da turma (escola virtual): os colegas de uma disciplina, só com apelido,
// boneco e patente. O banco confere quem pode ver e nunca devolve nome nem XP.

export interface Colega {
  apelido: string
  escolhas: Escolhas
  patente: string
  ehVoce: boolean
}

export async function carregarColegas(ofertaId: number): Promise<Colega[]> {
  const { data, error } = await supabase().rpc('colegas_da_turma', { p_turma_disciplina_id: ofertaId })
  if (error) throw error
  return (data ?? []).map((c) => ({
    apelido: c.apelido,
    escolhas: { ...avatarPadrao('aluno'), ...limparEscolhas(c.escolhas) },
    patente: c.patente,
    ehVoce: c.eh_voce,
  }))
}
