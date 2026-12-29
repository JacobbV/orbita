// Sons do jogo. O motor sai de gravações de carros de verdade (gravados.ts) ou,
// se a pessoa preferir, é montado por código (motores.ts). Vento, pneu, grama,
// mureta, batida e contagem são criados na hora, sem arquivo de áudio.

import type { NomeDoEstilo } from './carro3d'
import { abrirGravacao, GRAVADOS, type Trecho } from './gravados'
import { girosGravados, gravar, MOTORES } from './motores'

export interface Outro {
  estilo: NomeDoEstilo
  /** Distância em metros, lado (-1 a 1) e giro do motor. */
  distancia: number
  lado: number
  rpm: number
  forca: number
  /** Velocidade com que se aproxima, em m/s: muda o tom de quem passa. */
  chegando: number
}

export interface Ouvido {
  estilo: NomeDoEstilo
  /** Trocando de marcha neste instante. */
  trocando: boolean
  rpm: number
  /** Quanto o motor está fazendo força (0 a 1). */
  forca: number
  /** Velocidade para a frente, em m/s. */
  u: number
  derrapando: boolean
  freando: boolean
  naGrama: boolean
  /** De 0 (seco) a 3 (muito forte). */
  chovendo: number
  raspando: boolean
  /** Câmera de dentro: a lataria abafa o som. */
  dentro: boolean
  /** Força do vácuo (0 a 1). */
  vacuo: number
  /** Replay com câmera de fora: como o carro seguido chega ao ouvido. Sem isso, o ouvido vai no carro. */
  deFora?: { distancia: number; lado: number; chegando: number } | undefined
  /** O adversário mais perto de cada modelo. */
  outros: Outro[]
}

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

function ruido(ctx: BaseAudioContext) {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return b
}

export function criarSom(ctx: BaseAudioContext) {
  const geral = ctx.createGain()
  geral.gain.value = 0
  const teto = ctx.createDynamicsCompressor()
  teto.threshold.value = -14
  teto.ratio.value = 8
  const lataria = ctx.createBiquadFilter()
  lataria.type = 'lowpass'
  lataria.frequency.value = 20_000
  geral.connect(lataria).connect(teto).connect(ctx.destination)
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

  /** Pancada curta de ruído: estouro do escape, válvula da turbina, lata. */
  function sopro(tipo: BiquadFilterType, hz: number, q: number, alto: number, dura: number, quando = ctx.currentTime, fim = hz) {
    const fonte = ctx.createBufferSource()
    fonte.buffer = chiado
    const filtro = ctx.createBiquadFilter()
    filtro.type = tipo
    filtro.frequency.setValueAtTime(hz, quando)
    filtro.frequency.exponentialRampToValueAtTime(fim, quando + dura)
    filtro.Q.value = q
    const e = ctx.createGain()
    e.gain.setValueAtTime(alto, quando)
    e.gain.exponentialRampToValueAtTime(0.001, quando + dura)
    fonte.connect(filtro).connect(e).connect(geral)
    fonte.start(quando, Math.random())
    fonte.stop(quando + dura + 0.02)
  }

  interface Fita {
    b: AudioBuffer
    rpm: number
  }
  function emFita(dados: Float32Array<ArrayBuffer>, rpm: number): Fita {
    const b = ctx.createBuffer(1, dados.length, ctx.sampleRate)
    b.copyToChannel(dados, 0)
    return { b, rpm }
  }

  const gravadas = new Map<string, Fita>()
  function criada(estilo: NomeDoEstilo, rpm: number, forca: number) {
    const chave = `${estilo} ${rpm} ${forca}`
    let f = gravadas.get(chave)
    if (!f) {
      const dados = gravar(MOTORES[estilo], rpm, ctx.sampleRate, forca)
      const ciclos = Math.round((dados.length * rpm) / (120 * ctx.sampleRate))
      gravadas.set(chave, (f = emFita(dados, (ciclos * 120 * ctx.sampleRate) / dados.length)))
    }
    return f
  }

  // Gravações de carros de verdade; enquanto uma não abre, toca o motor criado
  const reais = new Map<NomeDoEstilo, { cheio: Fita[]; vazio: Fita[] }>()
  let querReal = true
  const guardar = (estilo: NomeDoEstilo, trechos: Trecho[]) => {
    const de = (tipo: string) => trechos.filter((t) => t.tipo === 'parado' || t.tipo === tipo).map((t) => emFita(t.dados as Float32Array<ArrayBuffer>, t.rpm))
    reais.set(estilo, { cheio: de('cheio'), vazio: trechos.some((t) => t.tipo === 'vazio') ? de('vazio') : [] })
  }
  const abertas = Promise.all((Object.keys(GRAVADOS) as NomeDoEstilo[]).map((e) => abrirGravacao(ctx, e).then((t) => guardar(e, t), () => undefined)))

  function motor(estilo: NomeDoEstilo, real?: { cheio: Fita[]; vazio: Fita[] }) {
    const giro = real ? GRAVADOS[estilo].giro : MOTORES[estilo].giro
    const giros = girosGravados(MOTORES[estilo])
    const filtro = ctx.createBiquadFilter()
    filtro.type = 'lowpass'
    filtro.Q.value = 0.5
    const volume = ctx.createGain()
    volume.gain.value = 0
    const lado = ctx.createStereoPanner()
    filtro.connect(volume).connect(lado).connect(geral)
    const inicio = ctx.currentTime + 0.02
    // Com o pé embaixo e sem o pé, cada giro tem a sua gravação
    const listas = real ? [real.cheio, real.vazio].filter((l) => l.length) : [1, 0].map((forca) => giros.map((rpm) => criada(estilo, rpm, forca)))
    const fitas = listas.map((lista) =>
      lista.map(({ b, rpm }) => {
        // Todas começam juntas e no mesmo compasso, para se misturarem sem se anular
        const fonte = ctx.createBufferSource()
        fonte.buffer = b
        fonte.loop = true
        const g = ctx.createGain()
        g.gain.value = 0
        fonte.connect(g).connect(filtro)
        fonte.playbackRate.value = giro[0] / rpm
        fonte.start(inicio)
        return { fonte, g, rpm }
      }),
    )
    return {
      tocar(rpm: number, forca: number, alto: number, panorama: number, chegando = 0) {
        const t = ctx.currentTime
        // O carro anda de 900 a 7500; cada motor tem a sua faixa de giro
        const subida = limitar((rpm - 900) / 6600, 0, 1)
        const agora = giro[0] + subida * (giro[1] - giro[0])
        const tom = 340 / (340 - limitar(chegando, -80, 80))
        fitas.forEach((fita, f) => {
          // Mistura os dois giros gravados mais próximos do atual
          const acima = fita.findIndex((x) => x.rpm > agora)
          const j = acima < 0 ? fita.length - 1 : Math.max(0, acima - 1)
          const [a, b] = [fita[j]!, fita[j + 1]]
          const entre = b ? limitar(Math.log(agora / a.rpm) / Math.log(b.rpm / a.rpm), 0, 1) : 0
          const peso = fitas.length === 1 ? 1 : Math.sqrt(f === 0 ? forca : 1 - forca)
          fita.forEach(({ fonte, g, rpm: gravado }, i) => {
            const perto = i === j ? 1 - entre : i === j + 1 ? entre : 0
            fonte.playbackRate.setTargetAtTime((agora / gravado) * tom, t, 0.025)
            g.gain.setTargetAtTime(Math.sin((perto * Math.PI) / 2) * peso, t, 0.03)
          })
        })
        filtro.frequency.setTargetAtTime(700 + subida * 3500 + forca * (2200 + subida * 7000), t, 0.05)
        volume.gain.setTargetAtTime(alto * (real ? 1.35 : 1) * (0.3 + 0.2 * subida + 0.5 * forca), t, 0.05)
        lado.pan.setTargetAtTime(limitar(panorama, -1, 1), t, 0.08)
      },
    }
  }

  // Monta aos poucos, enquanto a pessoa está no menu, para a corrida não engasgar
  const fila = (Object.keys(MOTORES) as NomeDoEstilo[]).flatMap((e) => girosGravados(MOTORES[e]).flatMap((rpm) => [1, 0].map((f) => () => criada(e, rpm, f))))
  const gravarProxima = () => {
    fila.shift()?.()
    if (fila.length) setTimeout(gravarProxima, 25)
  }
  // Só monta os motores criados se alguma gravação não abrir ou se a pessoa trocar
  let montou = false
  const montarCriados = () => {
    if (!montou) setTimeout(gravarProxima, 100)
    montou = true
  }
  void abertas.then(() => {
    if (reais.size < fila.length / 12) montarCriados()
  })

  // Cada motor é montado na primeira vez em que aparece
  const prontos = new Map<string, ReturnType<typeof motor>>()
  const nome = (quem: 'eu' | 'outro', estilo: NomeDoEstilo) => `${quem} ${estilo}${querReal && reais.has(estilo) ? ' real' : ''}`
  function ouvir(quem: 'eu' | 'outro', estilo: NomeDoEstilo) {
    const real = querReal ? reais.get(estilo) : undefined
    const chave = nome(quem, estilo)
    let feito = prontos.get(chave)
    if (!feito) prontos.set(chave, (feito = motor(estilo, real)))
    return feito
  }
  let forcaAntes = 0
  let trocavaAntes = false
  const assobio = ctx.createOscillator()
  assobio.type = 'sine'
  const doAssobio = ctx.createGain()
  doAssobio.gain.value = 0
  assobio.connect(doAssobio).connect(geral)
  assobio.start()
  let pressao = 0

  const vento = camada('bandpass', 500, 0.4)
  const pneu = camada('bandpass', 980, 7)
  const pneuAgudo = camada('bandpass', 1530, 11)
  const terra = camada('lowpass', 210, 0.6)
  const chuva = camada('highpass', 2400, 0.3)
  const metal = camada('bandpass', 2300, 1.4)

  return {
    /** Pistola que solta e aperta a roda. */
    pistola() {
      for (let i = 0; i < 9; i++) sopro('bandpass', 1900 + (i % 2) * 500, 3, 0.4, 0.05, ctx.currentTime + i * 0.045, 1500)
    },
    /** Engate seco e metálico de uma troca na hora certa. */
    engate() {
      sopro('bandpass', 1500, 2, 0.5, 0.05, ctx.currentTime, 600)
      sopro('bandpass', 3400, 5, 0.3, 0.07, ctx.currentTime + 0.03, 2600)
    },
    /** Termina quando as gravações abriram. */
    abertas,
    /** Motor gravado de carro de verdade ou motor criado por código. */
    motorReal(sim: boolean) {
      querReal = sim
      if (!sim) montarCriados()
    },
    /** Liga ou desliga tudo, sem estalo. */
    volume(v: number) {
      geral.gain.setTargetAtTime(v, ctx.currentTime, 0.06)
    },
    atualizar(k: Ouvido) {
      const t = ctx.currentTime
      const rapido = limitar(Math.abs(k.u) / 60, 0, 1)
      const m = MOTORES[k.estilo]
      const proximo = k.deFora ? 1 / (1 + (k.deFora.distancia / 9) ** 2) : 1
      for (const [chave, p] of prontos) if (chave.startsWith('eu') && chave !== nome('eu', k.estilo)) p.tocar(900, 0, 0, 0)
      ouvir('eu', k.estilo).tocar(k.rpm, k.forca, 0.95 * proximo, k.deFora?.lado ?? 0, k.deFora?.chegando ?? 0)
      const perto = new Set<string>()
      for (const o of k.outros) {
        perto.add(nome('outro', o.estilo))
        ouvir('outro', o.estilo).tocar(o.rpm, o.forca, 0.75 / (1 + (o.distancia / 8) ** 2), o.lado, o.chegando)
      }
      for (const [chave, p] of prontos) if (chave.startsWith('outro') && !perto.has(chave)) p.tocar(900, 0, 0, 0)

      lataria.frequency.setTargetAtTime(k.dentro ? 2600 : 20_000, t, 0.08)
      const giro = limitar((k.rpm - 900) / 6600, 0, 1)
      // Turbina: enche com o pé embaixo e solta o ar quando ele sai
      pressao += (k.forca * giro - pressao) * 0.05
      assobio.frequency.setTargetAtTime(2600 + pressao * 5200, t, 0.05)
      doAssobio.gain.setTargetAtTime(m.turbina * pressao ** 2 * 0.035 * proximo, t, 0.05)
      const tirou = forcaAntes > 0.6 && k.forca < 0.3
      if (tirou && pressao > 0.3 && m.turbina > 0) {
        sopro('bandpass', 3800, 1.2, 0.5 * pressao, 0.28, t, 1500)
        pressao *= 0.3
      }
      // Tirar o pé em giro alto: sobra gasolina, e ela estoura no escape
      if (tirou && giro > 0.5) {
        const quantos = k.trocando ? 1 : 2 + Math.floor(Math.random() * 4)
        for (let i = 0; i < quantos; i++) sopro('bandpass', 260 + Math.random() * 500, 0.9, m.estouros * (0.5 + Math.random() * 0.7), 0.07, t + 0.05 + i * (0.05 + Math.random() * 0.08), 120)
      }
      // Engate da marcha
      if (k.trocando && !trocavaAntes) sopro('lowpass', 340, 1, 0.35, 0.06, t)
      forcaAntes = k.forca
      trocavaAntes = k.trocando
      vento.filtro.frequency.setTargetAtTime(350 + rapido * 900, t, 0.1)
      vento.volume.gain.setTargetAtTime((k.deFora ? 0.02 : rapido ** 2 * (0.3 + 0.35 * k.vacuo)), t, 0.1)
      const canto = proximo * (k.naGrama ? 0 : k.derrapando ? 1.6 : k.freando && Math.abs(k.u) > 14 ? 0.45 : 0)
      pneu.filtro.frequency.setTargetAtTime(820 + rapido * 320, t, 0.08)
      pneu.volume.gain.setTargetAtTime(canto, t, 0.06)
      pneuAgudo.volume.gain.setTargetAtTime(canto * 0.5, t, 0.06)
      terra.volume.gain.setTargetAtTime(k.naGrama ? 0.9 * proximo * limitar(Math.abs(k.u) / 15, 0, 1) : 0, t, 0.05)
      chuva.volume.gain.setTargetAtTime(k.chovendo ? (0.05 + rapido * 0.05) * [0, 0.5, 1, 1.9][k.chovendo]! : 0, t, 0.3)
      metal.volume.gain.setTargetAtTime(k.raspando ? 0.35 * proximo * limitar(Math.abs(k.u) / 20, 0, 1) : 0, t, 0.03)
    },
    /** Trovão: um estalo, se o raio foi perto, e o ronco que rola e vai sumindo. */
    trovao(atraso: number) {
      const t = ctx.currentTime + atraso
      const perto = limitar(1.3 - atraso / 3, 0.25, 1)
      if (atraso < 1.4) sopro('bandpass', 1500, 0.5, 0.5 * perto, 0.35, t, 300)
      sopro('lowpass', 260, 0.5, 1.5 * perto, 1.9, t + 0.05, 60)
      for (let i = 0; i < 4; i++) sopro('lowpass', 120 + Math.random() * 90, 0.7, perto * (0.9 - i * 0.17), 1.1, t + 0.5 + i * (0.4 + Math.random() * 0.3), 50)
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
      for (const [f, dura, v] of [[1700, 0.16, 0.8], [420, 0.24, 1.1]] as const) sopro('bandpass', f, 0.9, alto * v, dura)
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
