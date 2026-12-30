// O jogo salvo inteiro: o que vai para a nuvem e como escolher entre o aparelho e ela.
import { esquecerCampeonato } from './campeonato'
import { esquecerCarreira } from './carreira'
import { esquecerPerfil } from './perfil'
import { esquecerRecordes } from './resultado'

const PREFIXO = 'corrida-realista:'
/** Ajustes do aparelho, que não são progresso, ficam de fora. */
const DO_APARELHO = ['manual', 'mudo', 'borrao', 'conta']
const doJogo = (chave: string) => chave.startsWith(PREFIXO) && !DO_APARELHO.includes(chave.slice(PREFIXO.length))
const chaves = () => Object.keys(localStorage).filter(doJogo)

/** Tudo em um texto só, para subir de uma vez. */
export const empacotar = () => JSON.stringify(Object.fromEntries(chaves().sort().map((c) => [c.slice(PREFIXO.length), localStorage.getItem(c)])))

export function desempacotar(texto: string) {
  const dados = JSON.parse(texto) as unknown
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return false
  esvaziar()
  for (const [nome, valor] of Object.entries(dados)) {
    if (typeof valor === 'string' && doJogo(PREFIXO + nome)) localStorage.setItem(PREFIXO + nome, valor)
  }
  return true
}

/** Deixa o aparelho como novo, para outra pessoa entrar. */
export function esvaziar() {
  chaves().forEach((c) => localStorage.removeItem(c))
  esquecerPerfil()
  esquecerCarreira()
  esquecerRecordes()
  esquecerCampeonato()
}

/** A quem pertence o que está no aparelho e em que versão. Sem dono, foi jogado sem conta. */
export interface Vinculo { uid: string | null; versao: number; sujo: boolean }
export function lerVinculo(): Vinculo {
  try {
    const v = JSON.parse(localStorage.getItem(`${PREFIXO}conta`) ?? 'null') as Vinculo | null
    if (v && typeof v.versao === 'number') return { uid: v.uid ?? null, versao: v.versao, sujo: v.sujo === true }
  } catch {
    // Estragado ou sem armazenamento: trata como sem conta
  }
  return { uid: null, versao: 0, sujo: true }
}
export const guardarVinculo = (v: Vinculo) => localStorage.setItem(`${PREFIXO}conta`, JSON.stringify(v))

export type Decisao = 'subir' | 'baixar' | 'nada' | 'zerar'
/**
 * O que fazer ao encontrar a nuvem. Quando os dois lados mudaram, fica o que tem mais pontos.
 * `zerar`: o aparelho tem o jogo de outra pessoa e a conta é nova.
 */
export function decidir(uid: string, aqui: Vinculo & { pontos: number }, nuvem: { versao: number; pontos: number } | null): Decisao {
  const deOutro = aqui.uid !== null && aqui.uid !== uid
  if (!nuvem) return deOutro ? 'zerar' : 'subir'
  if (deOutro) return 'baixar'
  if (aqui.uid === uid && aqui.versao === nuvem.versao) return aqui.sujo ? 'subir' : 'nada'
  if (aqui.uid === uid && !aqui.sujo) return 'baixar'
  return aqui.pontos > nuvem.pontos ? 'subir' : 'baixar'
}
