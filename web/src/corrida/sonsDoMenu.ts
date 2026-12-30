// Toques curtos do menu, criados na hora. Têm volume próprio: o som da corrida fica calado no menu.
export type ToqueDoMenu = 'passar' | 'entrar' | 'voltar' | 'trocar' | 'iniciar' | 'largar' | 'comprar'

export function criarSonsDoMenu(ctx: AudioContext) {
  const saida = ctx.createGain()
  saida.gain.value = 0.5
  saida.connect(ctx.destination)
  const chiado = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  chiado.getChannelData(0).forEach((_, i, d) => (d[i] = Math.random() * 2 - 1))

  function envelope(quando: number, alto: number, dura: number, ataque = 0.004) {
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, quando)
    g.gain.exponentialRampToValueAtTime(alto, quando + ataque)
    g.gain.exponentialRampToValueAtTime(0.0001, quando + dura)
    g.connect(saida)
    return g
  }
  function nota(tipo: OscillatorType, de: number, ate: number, alto: number, dura: number, atraso = 0, ataque?: number) {
    const t = ctx.currentTime + atraso
    const o = ctx.createOscillator()
    o.type = tipo
    o.frequency.setValueAtTime(de, t)
    o.frequency.exponentialRampToValueAtTime(ate, t + dura)
    o.connect(envelope(t, alto, dura, ataque))
    o.start(t)
    o.stop(t + dura + 0.02)
  }
  /** Vento de algo passando rápido. */
  function vento(de: number, ate: number, alto: number, dura: number, atraso = 0) {
    const t = ctx.currentTime + atraso
    const f = ctx.createBufferSource()
    f.buffer = chiado
    const filtro = ctx.createBiquadFilter()
    filtro.type = 'bandpass'
    filtro.Q.value = 1.2
    filtro.frequency.setValueAtTime(de, t)
    filtro.frequency.exponentialRampToValueAtTime(ate, t + dura)
    f.connect(filtro).connect(envelope(t, alto, dura, dura * 0.35))
    f.start(t)
    f.stop(t + dura)
  }
  const toques: Record<ToqueDoMenu, () => void> = {
    passar: () => nota('triangle', 1500, 1200, 0.09, 0.035),
    trocar: () => {
      nota('triangle', 780, 900, 0.18, 0.06)
      vento(2400, 3200, 0.05, 0.07)
    },
    entrar: () => {
      nota('triangle', 520, 540, 0.24, 0.09)
      nota('triangle', 780, 800, 0.24, 0.16, 0.055)
      vento(700, 3600, 0.16, 0.24)
    },
    // Chave de impacto da oficina e duas notas de confirmação
    comprar: () => {
      for (let i = 0; i < 6; i++) vento(1800, 3400, 0.22, 0.035, i * 0.045)
      nota('triangle', 660, 660, 0.24, 0.16, 0.3)
      nota('triangle', 990, 990, 0.24, 0.3, 0.4)
    },
    voltar: () => {
      nota('triangle', 640, 420, 0.2, 0.12)
      vento(2600, 600, 0.12, 0.2)
    },
    // Abertura: pancada grave e três notas que sobem
    iniciar: () => {
      nota('sine', 120, 38, 0.8, 0.7)
      vento(300, 5200, 0.3, 0.75)
      ;[392, 587, 784].forEach((f, i) => nota('sawtooth', f, f, 0.07, 0.55 - i * 0.08, 0.1 + i * 0.1, 0.02))
    },
    largar: () => {
      nota('sine', 95, 40, 0.8, 0.5)
      nota('sawtooth', 90, 420, 0.1, 0.5, 0, 0.12)
      vento(400, 6000, 0.35, 0.5)
    },
  }
  return (qual: ToqueDoMenu) => toques[qual]()
}
