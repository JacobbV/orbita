// Sons do jogo, todos criados por código no próprio navegador: motor, vento,
// pneu, grama, mureta, batida e contagem. Nenhum arquivo de áudio.

export interface Ouvido {
  rpm: number
  /** Quanto o motor está fazendo força (0 a 1). */
  forca: number
  /** Velocidade para a frente, em m/s. */
  u: number
  derrapando: boolean
  freando: boolean
  naGrama: boolean
  raspando: boolean
  /** Adversário mais perto: distância em metros, lado (-1 a 1) e giro do motor. */
  outro: { distancia: number; lado: number; rpm: number } | null
}

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

function ruido(ctx: BaseAudioContext) {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return b
}

/** Onda de um motor de seis cilindros: as harmônicas graves e médias dão o ronco. */
function ondaDoMotor(ctx: BaseAudioContext) {
  const partes = [0, 0.35, 0.5, 1, 0.42, 0.3, 0.62, 0.2, 0.16, 0.34, 0.1, 0.08, 0.16, 0.05, 0.04, 0.08]
  const seno = new Float32Array(partes.map((p, i) => p * Math.sin(i * 1.7)))
  const cosseno = new Float32Array(partes.map((p, i) => p * Math.cos(i * 1.7)))
  return ctx.createPeriodicWave(cosseno, seno)
}

export function criarSom(ctx: BaseAudioContext) {
  const geral = ctx.createGain()
  geral.gain.value = 0
  const teto = ctx.createDynamicsCompressor()
  teto.threshold.value = -14
  teto.ratio.value = 8
  geral.connect(teto).connect(ctx.destination)
  const chiado = ruido(ctx)

  function camada(tipo: BiquadFilterType, frequencia: number, q: number) {
    const fonte = ctx.createBufferSource()
    fonte.buffer = chiado
    fonte.loop = true
    const filtro = ctx.createBiquadFilter()
    filtro.type = tipo
    filtro.frequency.value = frequencia
    filtro.Q.value = q
    const volume = ctx.createGain()
    volume.gain.value = 0
    fonte.connect(filtro).connect(volume).connect(geral)
    fonte.start(0, Math.random())
    return { filtro, volume }
  }

  function motor() {
    const onda = ondaDoMotor(ctx)
    const filtro = ctx.createBiquadFilter()
    filtro.type = 'lowpass'
    filtro.Q.value = 0.8
    const volume = ctx.createGain()
    volume.gain.value = 0
    const lado = ctx.createStereoPanner()
    const osciladores = [1, 1.006, 0.5].map((razao, i) => {
      const o = ctx.createOscillator()
      o.setPeriodicWave(onda)
      const g = ctx.createGain()
      g.gain.value = [0.5, 0.35, 0.4][i]!
      o.connect(g).connect(filtro)
      o.start()
      return { o, razao }
    })
    filtro.connect(volume).connect(lado).connect(geral)
    return {
      tocar(rpm: number, forca: number, alto: number, panorama: number) {
        const t = ctx.currentTime
        // Uma volta completa do motor a cada duas do virabrequim
        for (const { o, razao } of osciladores) o.frequency.setTargetAtTime((rpm / 120) * razao, t, 0.03)
        filtro.frequency.setTargetAtTime(260 + rpm * 0.16 + forca * (900 + rpm * 0.32), t, 0.05)
        volume.gain.setTargetAtTime(alto * (0.45 + 0.55 * forca), t, 0.05)
        lado.pan.setTargetAtTime(limitar(panorama, -1, 1), t, 0.08)
      },
    }
  }

  const meu = motor()
  const deles = motor()
  const vento = camada('bandpass', 500, 0.4)
  const pneu = camada('bandpass', 980, 7)
  const pneuAgudo = camada('bandpass', 1530, 11)
  const terra = camada('lowpass', 210, 0.6)
  const metal = camada('bandpass', 2300, 1.4)

  return {
    /** Liga ou desliga tudo, sem estalo. */
    volume(v: number) {
      geral.gain.setTargetAtTime(v, ctx.currentTime, 0.06)
    },
    atualizar(k: Ouvido) {
      const t = ctx.currentTime
      const rapido = limitar(Math.abs(k.u) / 60, 0, 1)
      meu.tocar(k.rpm, k.forca, 1.1, 0)
      const o = k.outro
      deles.tocar(o?.rpm ?? 900, 0.8, o ? 0.6 / (1 + (o.distancia / 9) ** 2) : 0, o?.lado ?? 0)
      vento.filtro.frequency.setTargetAtTime(350 + rapido * 900, t, 0.1)
      vento.volume.gain.setTargetAtTime(rapido ** 2 * 0.3, t, 0.1)
      const canto = k.naGrama ? 0 : k.derrapando ? 1.6 : k.freando && Math.abs(k.u) > 14 ? 0.45 : 0
      pneu.filtro.frequency.setTargetAtTime(820 + rapido * 320, t, 0.08)
      pneu.volume.gain.setTargetAtTime(canto, t, 0.06)
      pneuAgudo.volume.gain.setTargetAtTime(canto * 0.5, t, 0.06)
      terra.volume.gain.setTargetAtTime(k.naGrama ? 0.9 * limitar(Math.abs(k.u) / 15, 0, 1) : 0, t, 0.05)
      metal.volume.gain.setTargetAtTime(k.raspando ? 0.35 * limitar(Math.abs(k.u) / 20, 0, 1) : 0, t, 0.03)
    },
    /** Batida: um baque grave e o estalo da lata. `forca` em m/s. */
    bater(forca: number) {
      const t = ctx.currentTime
      const alto = limitar(forca / 9, 0.12, 1)
      const grave = ctx.createOscillator()
      const g = ctx.createGain()
      grave.frequency.setValueAtTime(130, t)
      grave.frequency.exponentialRampToValueAtTime(42, t + 0.18)
      g.gain.setValueAtTime(alto, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28)
      grave.connect(g).connect(geral)
      grave.start(t)
      grave.stop(t + 0.3)
      for (const [f, dura, v] of [[1700, 0.16, 0.8], [420, 0.24, 1.1]] as const) {
        const fonte = ctx.createBufferSource()
        fonte.buffer = chiado
        const filtro = ctx.createBiquadFilter()
        filtro.type = 'bandpass'
        filtro.frequency.value = f
        filtro.Q.value = 0.9
        const e = ctx.createGain()
        e.gain.setValueAtTime(alto * v, t)
        e.gain.exponentialRampToValueAtTime(0.001, t + dura)
        fonte.connect(filtro).connect(e).connect(geral)
        fonte.start(t, Math.random())
        fonte.stop(t + dura + 0.02)
      }
    },
    /** Bipe da contagem; o da largada é mais agudo e comprido. */
    bipe(largada: boolean) {
      const t = ctx.currentTime
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      const dura = largada ? 0.6 : 0.16
      o.type = 'triangle'
      o.frequency.value = largada ? 1046 : 523
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.01)
      g.gain.setValueAtTime(0.3, t + dura * 0.6)
      g.gain.exponentialRampToValueAtTime(0.001, t + dura)
      o.connect(g).connect(geral)
      o.start(t)
      o.stop(t + dura + 0.02)
    },
  }
}

export type Som = ReturnType<typeof criarSom>
