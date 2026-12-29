// A faixa dos boxes: asfalto do lado direito da reta de largada, por dentro da mureta.
import { LARGURA, type Pista } from './pista'

const MEIA = LARGURA / 2
export const BOXES = {
  /** Começo e fim da faixa, em metros a partir do início da pista (a largada fica em 20). */
  de: -62,
  ate: 172,
  /** Metros para entrar e para sair. */
  rampa: 42,
  /** Beira de fora do asfalto dos boxes. */
  fora: 17.8,
  /** Vagas: primeira, distância entre elas e quantas são. */
  vaga: 28,
  entre: 15,
  vagas: 6,
  /** Meio das vagas. */
  meio: 15,
}

/** Velocidade máxima na faixa dos boxes, em m/s: 60 km/h. */
export const LIMITE_DOS_BOXES = 60 / 3.6
/** Segundos parado para trocar os quatro pneus. */
export const TROCA = 3.4
/** Onde fica a vaga de cada participante. O jogador, o último da lista, usa a última. */
export const vagaDe = (i: number) => BOXES.vaga + i * BOXES.entre

/** Posição ao longo da pista contada de -volta/2 a volta/2, para a faixa que cruza o zero. */
export const perto = (pista: Pista, s: number) => ((((s + pista.volta / 2) % pista.volta) + pista.volta) % pista.volta) - pista.volta / 2

/** Até onde vai o asfalto dos boxes, do lado direito, em `s`; fora deles, é a beira da pista. */
export function beiraDosBoxes(pista: Pista, s: number) {
  const onde = perto(pista, s)
  const entra = Math.min(1, Math.max(0, (onde - BOXES.de) / BOXES.rampa))
  const sai = Math.min(1, Math.max(0, (BOXES.ate - onde) / BOXES.rampa))
  const t = Math.min(entra, sai)
  return MEIA + (BOXES.fora - MEIA) * t * t * (3 - 2 * t)
}

/** Rodando na faixa dos boxes, já separado da pista. */
export const naFaixa = (pista: Pista, s: number, lado: number) => lado > MEIA + 2 && lado < beiraDosBoxes(pista, s)

/** Caminho do computador pelos boxes: entra, encosta na vaga, sai. */
export function caminhoDosBoxes(s: number, vaga: number, pronto: boolean) {
  const rolagem = 11.9
  const suave = (a: number, b: number) => {
    const t = Math.min(1, Math.max(0, (s - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  if (s < BOXES.de + BOXES.rampa) return 4.6 + (rolagem - 4.6) * suave(BOXES.de + 8, BOXES.de + BOXES.rampa)
  if (s > BOXES.ate - BOXES.rampa - 4) return rolagem + (4.6 - rolagem) * suave(BOXES.ate - BOXES.rampa - 4, BOXES.ate - 6)
  return rolagem + (pronto ? 0 : (BOXES.meio - rolagem) * suave(vaga - 26, vaga - 8))
}

/** Fora da pista e fora dos boxes. A zebra ainda conta como asfalto. */
export function foraDoAsfalto(pista: Pista, s: number, lado: number) {
  return Math.abs(lado) > MEIA + 0.9 && !(lado > 0 && lado < beiraDosBoxes(pista, s))
}
