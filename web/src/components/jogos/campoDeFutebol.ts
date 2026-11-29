import type { CoresMini } from '../../arte/escola-boneco'
import type { Estado } from '../../lib/futebol'
import { ALTURA, LARGURA } from '../../lib/pixelArt/canvas'
import { carregarArteDoFutebol, desenharCenaDoFutebol, type ArteDoFutebol } from '../../lib/pixelArt/cenas/futebol'
import { PoolDeParticulas } from '../../lib/pixelArt/particulas'

export { ALTURA, LARGURA }

export interface OpcoesDoCampo {
  /** Boneco de quem comanda o Sol. */
  meus: CoresMini
  /** Boneco de quem comanda o Gelo (partida ao vivo); sem isso o Gelo é do computador. */
  doGelo?: CoresMini
  /** Equipe de quem está olhando, para marcar o jogador comandado. */
  minhaEquipe?: 'sol' | 'gelo'
  /** Vê o campo ao contrário (quem joga de Gelo ataca para a direita da tela). */
  espelhar?: boolean
}

// Só um campo aparece por vez; a arte e as partículas são compartilhadas.
let arte: ArteDoFutebol = { fundo: null }
let carregando = false
const particulas = new PoolDeParticulas(80, 5)
let ultimoTempo = 0

/** Desenha a cena em pixels do futebol espacial (a regra do jogo não muda). */
export function pintarCampo(c: CanvasRenderingContext2D, e: Estado, o: OpcoesDoCampo) {
  if (!carregando) {
    carregando = true
    carregarArteDoFutebol().then((a) => {
      arte = a
    })
  }
  const dt = e.tempo - ultimoTempo
  ultimoTempo = e.tempo
  particulas.passo(dt > 0 && dt < 0.2 ? dt : 1 / 60)
  desenharCenaDoFutebol(c, e, particulas, arte, o)
}
