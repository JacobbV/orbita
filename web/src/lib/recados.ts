import { supabase } from './supabase'

// Recados dos alunos ao professor, feitos na COPED da escola virtual.
// O banco confere tudo (aprovação, limite de 5 por dia, tamanho); a tela só
// ajuda a preencher.

export const ASSUNTOS = [
  { id: 'aula', rotulo: 'Dúvida de aula' },
  { id: 'exercicio', rotulo: 'Dúvida de exercício' },
  { id: 'prova', rotulo: 'Prova' },
  { id: 'outro', rotulo: 'Outro assunto' },
] as const

export type Assunto = (typeof ASSUNTOS)[number]['id']

export const MAX_RECADO = 300
export const MAX_RESPOSTA = 600
export const MAX_ATENDIMENTO = 200

export function rotuloDoAssunto(id: string): string {
  return ASSUNTOS.find((a) => a.id === id)?.rotulo ?? 'Outro assunto'
}

export interface Recado {
  id: number
  assunto: string
  texto: string
  criadoEm: string
  resposta: string | null
  respondidoEm: string | null
  respostaLida: boolean
}

export interface RecadoDoProfessor extends Omit<Recado, 'respostaLida'> {
  alunoId: string
  nome: string
  apelido: string | null
  turmas: string | null
}

/** Confere o recado antes de mandar; devolve o aviso ou null se está tudo certo. */
export function problemaNoRecado(assunto: string, texto: string): string | null {
  if (!ASSUNTOS.some((a) => a.id === assunto)) return 'Escolha o assunto do recado.'
  const limpo = texto.trim()
  if (!limpo) return 'Escreva o recado antes de enviar.'
  if (limpo.length > MAX_RECADO) return `O recado pode ter no máximo ${MAX_RECADO} letras.`
  return null
}

/** Quantas respostas do professor o aluno ainda não leu. */
export function respostasNovas(recados: Recado[]): number {
  return recados.filter((r) => r.resposta && !r.respostaLida).length
}

export async function meusRecados(): Promise<Recado[]> {
  const { data, error } = await supabase()
    .from('recados')
    .select('id, assunto, texto, criado_em, resposta, respondido_em, resposta_lida')
    .order('criado_em', { ascending: false })
    .limit(30)
  if (error) throw error
  return (data ?? []).map((r) => ({
    id: r.id,
    assunto: r.assunto,
    texto: r.texto,
    criadoEm: r.criado_em,
    resposta: r.resposta,
    respondidoEm: r.respondido_em,
    respostaLida: r.resposta_lida,
  }))
}

export async function enviarRecado(assunto: Assunto, texto: string): Promise<void> {
  const { error } = await supabase().rpc('enviar_recado', { p_assunto: assunto, p_texto: texto.trim() })
  if (error) throw error
}

export async function marcarRespostasLidas(): Promise<void> {
  const { error } = await supabase().rpc('marcar_respostas_lidas')
  if (error) throw error
}

export async function horarioDeAtendimento(): Promise<string> {
  const { data, error } = await supabase().rpc('horario_de_atendimento')
  if (error) throw error
  return data ?? ''
}

export async function salvarHorarioDeAtendimento(texto: string): Promise<void> {
  const { error } = await supabase().rpc('salvar_horario_de_atendimento', { p_texto: texto.trim() })
  if (error) throw error
}

export async function recadosDoProfessor(): Promise<RecadoDoProfessor[]> {
  const { data, error } = await supabase().rpc('recados_do_professor')
  if (error) throw error
  return (data ?? []).map((r) => ({
    id: r.id,
    alunoId: r.aluno_id,
    nome: r.nome,
    apelido: r.apelido ?? null,
    turmas: r.turmas ?? null,
    assunto: r.assunto,
    texto: r.texto,
    criadoEm: r.criado_em,
    resposta: r.resposta ?? null,
    respondidoEm: r.respondido_em ?? null,
  }))
}

export async function responderRecado(id: number, resposta: string): Promise<void> {
  const { error } = await supabase().rpc('responder_recado', { p_id: id, p_resposta: resposta.trim() })
  if (error) throw error
}

/** Data curta em português, no fuso de quem vê. */
export function quando(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}
