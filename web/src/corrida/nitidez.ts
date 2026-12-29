// Nitidez que se ajusta sozinha: cai um degrau quando os quadros caem e volta quando sobra folga.

/** O navegador sem placa de vídeo faz todas as contas no processador e fica dezenas de vezes mais lento. */
export const semPlaca = (nome: string) => /swiftshader|llvmpipe|softpipe|basic render|software/i.test(nome)

/** Pontos desenhados para cada ponto da tela. */
export const DEGRAUS = [0.5, 0.7, 0.8, 0.9, 1, 1.15, 1.3, 1.5]
/** Segundos seguidos lentos para descer, e bons para tentar subir. */
const DESCE = 2
const SOBE = 12
/** Abaixo disso não adianta descer aos poucos: vai direto para o mais leve. */
const TRAVANDO = 25
/** Depois de uma subida que não deu certo, espera bem mais. */
const CASTIGO = 90

export function criarNitidez(daTela: number) {
  const degraus = [...DEGRAUS.filter((d) => d < daTela - 0.01), Math.min(daTela, DEGRAUS[DEGRAUS.length - 1]!)]
  const topo = degraus.length - 1
  let i = topo
  let ruins = 0
  let bons = 0
  let espera = SOBE
  let desdeQueSubiu = Infinity
  return {
    valor: () => degraus[i]!,
    /** Um segundo de jogo. Devolve 'mudou', 'fundo' (não dá para descer mais), 'travando' (desceu tudo de uma vez) ou nulo. */
    segundo(quadros: number): 'mudou' | 'fundo' | 'travando' | null {
      desdeQueSubiu++
      if (quadros < 52) {
        bons = 0
        if (++ruins < (quadros < TRAVANDO ? DESCE + 1 : DESCE)) return null
        ruins = 0
        if (desdeQueSubiu < 10) espera = CASTIGO
        if (i === 0) return quadros < 45 ? 'fundo' : null
        if (quadros < TRAVANDO) {
          i = 0
          return 'travando'
        }
        // Muito lento: pula um degrau
        i = Math.max(0, i - (quadros < 38 ? 2 : 1))
        return 'mudou'
      }
      ruins = 0
      if (quadros < 57 || i === topo) {
        bons = 0
        return null
      }
      if (++bons < espera) return null
      bons = 0
      desdeQueSubiu = 0
      i++
      return 'mudou'
    },
  }
}
