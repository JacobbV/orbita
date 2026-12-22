// Professor participante: o professor anda na escola e joga com os alunos, e
// todo mundo vê que é ele. Ele fala pelo canal privado "professor" do Realtime,
// onde o banco só deixa o professor escrever. Por isso o selo vale só para o
// que chega por esse canal; nos canais abertos ("escola" e "jogos") ninguém
// pode aparecer como professor.

import { supabase } from './supabase'

/** Tópico do canal onde só o professor fala (ver a migration professor_participante). */
export const TOPICO_DO_PROFESSOR = 'professor'

/** Nome com cara de professor ("Prof.", "Professora"...), que um aluno não pode usar nos canais abertos. */
export function pareceProfessor(nome: string): boolean {
  const limpo = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
  return limpo.includes('prof') || limpo.includes('docente')
}

/** Apelido vindo de um canal aberto: se tentar imitar o professor, vira "Astronauta". */
export function apelidoDeAluno(apelido: string): string {
  return pareceProfessor(apelido) ? 'Astronauta' : apelido
}

let idsGuardados: Promise<Set<string>> | null = null

/** Contas de professor (só para professores e alunos aprovados). Guardadas depois da primeira vez. */
export function idsDosProfessores(): Promise<Set<string>> {
  idsGuardados ??= (async () => {
    const { data, error } = await supabase().rpc('ids_dos_professores')
    if (error) throw error
    return new Set((data ?? []).filter((id): id is string => typeof id === 'string'))
  })().catch(() => {
    idsGuardados = null
    return new Set<string>()
  })
  return idsGuardados
}

/** Só para testes. */
export function esquecerIdsDosProfessores(): void {
  idsGuardados = null
}

export interface NomeDoAluno {
  nome: string
  turmas: string
}

/** Só o professor: nome e turmas de quem está na escola (até 60 por vez). */
export async function nomesDosAlunos(ids: string[]): Promise<Map<string, NomeDoAluno>> {
  const mapa = new Map<string, NomeDoAluno>()
  if (ids.length === 0) return mapa
  const { data, error } = await supabase().rpc('alunos_na_escola', { p_ids: ids.slice(0, 60) })
  if (error) throw error
  for (const a of data ?? []) mapa.set(a.id, { nome: a.nome, turmas: a.turmas })
  return mapa
}
