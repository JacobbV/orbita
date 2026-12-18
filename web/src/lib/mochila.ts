import { PECAS, type Camada, type Peca } from '../arte/avatar'
import type { Loja } from './loja'
import { situacaoDaPeca } from './loja'
import type { MedalhaDoAluno } from './medalhas'

// Mochila do Hangar (18/12/2026): tudo o que o aluno já tem, num só lugar.
// Nada é guardado à parte: a lista sai das peças liberadas pela patente (XP),
// das compradas na loja, dos troféus dos chefes e das medalhas ganhas.

/** Espaços do boneco, na ordem em que aparecem (cinco à esquerda, quatro à direita). */
export const VAGAS: { camada: Camada; rotulo: string }[] = [
  { camada: 'acessorio-cabeca', rotulo: 'Cabeça' },
  { camada: 'acessorio-rosto', rotulo: 'Rosto' },
  { camada: 'roupa', rotulo: 'Roupa' },
  { camada: 'parte-de-baixo', rotulo: 'Calça' },
  { camada: 'pes', rotulo: 'Pés' },
  { camada: 'acessorio-corpo', rotulo: 'Peito' },
  { camada: 'costas', rotulo: 'Costas' },
  { camada: 'pet', rotulo: 'Pet' },
  { camada: 'fundo', rotulo: 'Fundo' },
]

const CAMADAS_DA_MOCHILA = new Set<Camada>(VAGAS.map((v) => v.camada))

/** Troféus dos chefes da unidade: peças raras (ids da arte). */
export const TROFEUS_DOS_CHEFES: Record<string, string> = {
  'chefe-bugzilla': 'Derrotou o Bugzilla',
  'pet-hidra': 'Derrotou a Hidra do If',
  'chefe-verme': 'Derrotou o Verme do Loop Infinito',
  'chefe-colosso': 'Derrotou o Colosso de Matrizes',
}

export type Raridade = 'rara' | 'loja' | 'comum'

export interface ItemDaMochila {
  id: string
  nome: string
  camada: Camada
  raridade: Raridade
  /** De onde veio, em uma frase. */
  origem: string
  peca: Peca
}

export type FiltroDaMochila = 'tudo' | 'trofeus' | 'roupas' | 'acessorios' | 'extras' | 'medalhas' | Camada

export const FILTROS: { id: FiltroDaMochila; rotulo: string }[] = [
  { id: 'tudo', rotulo: 'Tudo' },
  { id: 'trofeus', rotulo: 'Troféus' },
  { id: 'roupas', rotulo: 'Roupas' },
  { id: 'acessorios', rotulo: 'Acessórios' },
  { id: 'extras', rotulo: 'Pets e fundos' },
  { id: 'medalhas', rotulo: 'Medalhas' },
]

export function origemDaPeca(p: Peca, loja: Pick<Loja, 'pecas' | 'compradas'> | null): { raridade: Raridade; origem: string } {
  const trofeu = TROFEUS_DOS_CHEFES[p.id]
  if (trofeu) return { raridade: 'rara', origem: trofeu }
  if (loja?.compradas.has(p.id)) return { raridade: 'loja', origem: 'Comprado na loja' }
  const xp = loja?.pecas.get(p.id)?.xpMinimo ?? p.xpMinimo
  if (xp > 0) return { raridade: 'comum', origem: `Liberado pela patente (${xp} XP)` }
  return { raridade: 'comum', origem: 'Peça inicial' }
}

/**
 * Peças que o perfil tem. O ninja tem todas; aluno e professor, só as do seu
 * papel, com XP suficiente e (no caso da loja) já compradas. Troféu de chefe só
 * entra quando o banco libera a peça, ou seja, quando ela já aparece como livre.
 */
export function montarItens(opcoes: {
  papel: 'aluno' | 'professor'
  ninja: boolean
  loja: Loja | null
}): ItemDaMochila[] {
  const { papel, ninja, loja } = opcoes
  const itens: ItemDaMochila[] = []
  for (const p of PECAS) {
    if (!CAMADAS_DA_MOCHILA.has(p.camada)) continue
    if (!(ninja || p.para === 'todos' || p.para === papel)) continue
    if (loja && !ninja) {
      const s = situacaoDaPeca(p.id, loja, p.xpMinimo)
      if (s.tipo !== 'livre') continue
    }
    const { raridade, origem } = origemDaPeca(p, ninja ? null : loja)
    itens.push({ id: p.id, nome: p.nome, camada: p.camada, raridade, origem, peca: p })
  }
  // Troféus primeiro, depois a ordem do catálogo.
  return itens.sort((a, b) => Number(b.raridade === 'rara') - Number(a.raridade === 'rara'))
}

const ROUPAS = new Set<Camada>(['roupa', 'parte-de-baixo', 'pes'])
const ACESSORIOS = new Set<Camada>(['acessorio-cabeca', 'acessorio-rosto', 'acessorio-corpo', 'costas'])
const EXTRAS = new Set<Camada>(['pet', 'fundo'])

export function filtrarItens(itens: ItemDaMochila[], filtro: FiltroDaMochila): ItemDaMochila[] {
  switch (filtro) {
    case 'tudo':
      return itens
    case 'trofeus':
      return itens.filter((i) => i.raridade === 'rara')
    case 'roupas':
      return itens.filter((i) => ROUPAS.has(i.camada))
    case 'acessorios':
      return itens.filter((i) => ACESSORIOS.has(i.camada))
    case 'extras':
      return itens.filter((i) => EXTRAS.has(i.camada))
    case 'medalhas':
      return []
    default:
      return itens.filter((i) => i.camada === filtro)
  }
}

/** Medalhas que entram na mochila (só as ganhas; no Modo Ninja, todas). */
export function medalhasDaMochila(medalhas: MedalhaDoAluno[], ninja: boolean): MedalhaDoAluno[] {
  return medalhas.filter((m) => ninja || m.ganhaEm !== null)
}

/** Quantos troféus de chefe o perfil já tem e quantos existem. */
export function contarTrofeus(itens: ItemDaMochila[]): { tem: number; total: number } {
  return { tem: itens.filter((i) => i.raridade === 'rara').length, total: Object.keys(TROFEUS_DOS_CHEFES).length }
}
