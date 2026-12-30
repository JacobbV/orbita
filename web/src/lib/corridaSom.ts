// Sons da Corrida Orbital, gerados na hora pelo navegador (nenhum arquivo de áudio).

const CHAVE = 'orbita:corrida:mudo'
export function somDesligado(): boolean {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}
export function guardarSomDesligado(mudo: boolean) {
  try {
    localStorage.setItem(CHAVE, mudo ? '1' : '0')
  } catch {
    // sem armazenamento: vale só para esta partida
  }
}

export type EfeitoDaCorrida = 'bip' | 'largada' | 'moeda' | 'impulso' | 'batida' | 'volta' | 'chegada'

/** Notas de cada efeito: frequência (Hz), começo e duração (s). */
const NOTAS: Record<Exclude<EfeitoDaCorrida, 'batida'>, readonly (readonly [number, number, number])[]> = {
  bip: [[440, 0, 0.12]],
  largada: [[880, 0, 0.35]],
  moeda: [[988, 0, 0.06], [1319, 0.06, 0.1]],
  impulso: [[330, 0, 0.07], [494, 0.06, 0.07], [740, 0.12, 0.14]],
  volta: [[659, 0, 0.1], [880, 0.11, 0.16]],
  chegada: [[523, 0, 0.12], [659, 0.13, 0.12], [784, 0.26, 0.12], [1047, 0.39, 0.4]],
}

export interface SomDaCorrida {
  /** Ronco do motor: velocidade de 0 a 1. */
  motor(velocidade: number, turbo: boolean): void
  tocar(efeito: EfeitoDaCorrida): void
  calar(): void
  fechar(): void
}

const MUDO: SomDaCorrida = { motor() {}, tocar() {}, calar() {}, fechar() {} }

export function criarSom(): SomDaCorrida {
  if (typeof AudioContext === 'undefined') return MUDO
  let ctx: AudioContext
  try {
    ctx = new AudioContext()
  } catch {
    return MUDO
  }
  // O navegador só libera o áudio depois de um toque ou de uma tecla.
  const acordar = () => void ctx.resume().catch(() => {})
  acordar()
  window.addEventListener('pointerdown', acordar)
  window.addEventListener('keydown', acordar)

  const ronco = ctx.createOscillator()
  ronco.type = 'sawtooth'
  const filtro = ctx.createBiquadFilter()
  filtro.type = 'lowpass'
  filtro.frequency.value = 500
  const volume = ctx.createGain()
  volume.gain.value = 0
  ronco.connect(filtro).connect(volume).connect(ctx.destination)
  ronco.start()

  const chiado = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.3), ctx.sampleRate)
  const amostras = chiado.getChannelData(0)
  for (let i = 0; i < amostras.length; i++) amostras[i] = (Math.random() * 2 - 1) * (1 - i / amostras.length)

  return {
    motor(v, turbo) {
      const t = ctx.currentTime
      // três marchas: o giro sobe e cai um pouco na troca
      const marcha = Math.min(2, Math.floor(v * 3))
      const giro = v * 3 - marcha
      ronco.frequency.setTargetAtTime(45 + marcha * 14 + giro * 55 + (turbo ? 30 : 0), t, 0.05)
      filtro.frequency.setTargetAtTime(350 + v * 700 + (turbo ? 600 : 0), t, 0.05)
      volume.gain.setTargetAtTime(0.02 + v * 0.025, t, 0.1)
    },
    tocar(efeito) {
      const t = ctx.currentTime
      if (efeito === 'batida') {
        const fonte = ctx.createBufferSource()
        fonte.buffer = chiado
        const g = ctx.createGain()
        g.gain.value = 0.25
        fonte.connect(g).connect(ctx.destination)
        fonte.start(t)
        return
      }
      for (const [hz, inicio, dura] of NOTAS[efeito]) {
        const o = ctx.createOscillator()
        o.type = 'square'
        o.frequency.value = hz
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.06, t + inicio)
        g.gain.exponentialRampToValueAtTime(0.001, t + inicio + dura)
        o.connect(g).connect(ctx.destination)
        o.start(t + inicio)
        o.stop(t + inicio + dura)
      }
    },
    calar() {
      volume.gain.setTargetAtTime(0, ctx.currentTime, 0.03)
    },
    fechar() {
      window.removeEventListener('pointerdown', acordar)
      window.removeEventListener('keydown', acordar)
      void ctx.close().catch(() => {})
    },
  }
}
