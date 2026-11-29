import type { CoresMini } from '../../arte/escola-boneco'
import type { Estado } from '../../lib/futebol'
import { ALTURA_FUTEBOL, carregarArteDoFutebol, desenharCenaDoFutebol, LARGURA_FUTEBOL, type ArteDoFutebol } from '../../lib/pixelArt/cenas/futebol'

export const LARGURA = LARGURA_FUTEBOL
export const ALTURA = ALTURA_FUTEBOL

export interface OpcoesDoCampo {
  /** Boneco de quem comanda o Sol. */
  meus: CoresMini
  /** Boneco de quem comanda o Gelo (partida ao vivo); sem isso o Gelo é do computador. */
  doGelo?: CoresMini
  /** Equipe de quem está olhando, para marcar o jogador comandado. */
  minhaEquipe?: 'sol' | 'gelo'
  /** Vê o campo ao contrário (quem joga de Gelo ataca para a direita da tela). */
  espelhar?: boolean
  /** Nomes dos jogadores de cada equipe, na ordem da formação. */
  nomes?: Partial<Record<'sol' | 'gelo', readonly string[]>>
  /** Nomes das equipes no placar. */
  equipes?: Partial<Record<'sol' | 'gelo', string>>
}

// Só um campo aparece por vez; a arte é compartilhada.
let arte: ArteDoFutebol = { fundo: null }
let carregando = false

/** Desenha a cena do futebol espacial (a regra do jogo não muda). */
export function pintarCampo(c: CanvasRenderingContext2D, e: Estado, o: OpcoesDoCampo) {
  if (!carregando) {
    carregando = true
    carregarArteDoFutebol().then((a) => {
      arte = a
    })
  }
  desenharCenaDoFutebol(c, e, arte, o)
}
