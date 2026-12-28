// Página do teste da etapa 1: controles, painel e laço do jogo.
import { criarCena } from './cena'
import { anguloMaximo, ASFALTO, GRAMA, novoCarro, simular, type Comandos } from './fisica'
import { encostarNaMureta, LARGURA, localizar, VOLTA } from './pista'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

function tempo(s: number) {
  const m = Math.floor(s / 60)
  return `${m}:${(s - m * 60).toFixed(2).padStart(5, '0').replace('.', ',')}`
}

function iniciar() {
  let toque = window.matchMedia('(pointer: coarse)').matches
  document.body.classList.toggle('toque', toque)
  const cena = criarCena(el<HTMLCanvasElement>('pista'), toque)
  window.addEventListener('resize', cena.redimensionar)

  const teclas = new Set<string>()
  const toques = { volante: 0, acelerador: 0, freio: 0 }
  let carro = novoCarro(0, 5)
  let volante = 0
  let cronometro = 0
  let meiaVolta = false
  let ultimoS = 5
  let ultima: number | null = null
  let melhor: number | null = null
  let valendo = false

  function recomecar() {
    carro = novoCarro(0, 5)
    cronometro = 0
    meiaVolta = false
    ultimoS = 5
    valendo = false
  }

  const usadas = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyR']
  // Alguns teclados não informam o código físico da tecla: usa a letra
  const codigo = (e: KeyboardEvent) => e.code || (e.key.length === 1 && e.key !== ' ' ? `Key${e.key.toUpperCase()}` : e.key === ' ' ? 'Space' : e.key)
  window.addEventListener('keydown', (e) => {
    const tecla = codigo(e)
    if (!usadas.includes(tecla)) return
    e.preventDefault()
    if (tecla === 'KeyR') recomecar()
    else teclas.add(tecla)
  })
  window.addEventListener('keyup', (e) => teclas.delete(codigo(e)))
  window.addEventListener('blur', () => teclas.clear())
  window.addEventListener('touchstart', () => {
    toque = true
    document.body.classList.add('toque')
  })

  // Volante na tela: arrastar para os lados
  const roda = el('volante')
  let dedo: number | null = null
  let inicioX = 0
  roda.addEventListener('pointerdown', (e) => {
    dedo = e.pointerId
    inicioX = e.clientX
    roda.setPointerCapture(e.pointerId)
  })
  roda.addEventListener('pointermove', (e) => {
    if (e.pointerId === dedo) toques.volante = limitar((e.clientX - inicioX) / 70, -1, 1)
  })
  for (const fim of ['pointerup', 'pointercancel'] as const) {
    roda.addEventListener(fim, () => {
      dedo = null
      toques.volante = 0
    })
  }
  for (const [id, nome] of [['acelerar', 'acelerador'], ['frear', 'freio']] as const) {
    const pedal = el(id)
    pedal.addEventListener('pointerdown', (e) => {
      pedal.setPointerCapture(e.pointerId)
      toques[nome] = 1
    })
    for (const fim of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      pedal.addEventListener(fim, () => (toques[nome] = 0))
    }
  }
  // iPhone não tem tela cheia para páginas: esconde o botão
  el('telacheia').hidden = !document.fullscreenEnabled
  el('recomecar').addEventListener('click', recomecar)
  // O botão clicado não fica com o foco, senão o Espaço apertaria ele de novo
  document.addEventListener('click', () => (document.activeElement as HTMLElement | null)?.blur())
  el('telacheia').addEventListener('click', () => {
    void document.documentElement.requestFullscreen?.().catch(() => undefined)
  })
  document.addEventListener('contextmenu', (e) => e.preventDefault())

  let antes = performance.now()
  let quadros = 0
  let desdeFluidez = antes

  function quadro(agora: number) {
    const dt = Math.min((agora - antes) / 1000, 0.1)
    antes = agora

    const tem = (...c: string[]) => (c.some((t) => teclas.has(t)) ? 1 : 0)
    const lado = tem('ArrowRight', 'KeyD') - tem('ArrowLeft', 'KeyA')
    // No teclado o volante gira aos poucos; no toque ele segue o dedo
    const alvo = dedo === null ? lado : toques.volante
    const rapidez = dedo !== null ? 12 : lado === 0 ? 7 : 2.4
    volante += limitar(alvo - volante, -rapidez * dt, rapidez * dt)
    const k: Comandos = {
      volante,
      acelerador: Math.max(tem('ArrowUp', 'KeyW'), toques.acelerador),
      freio: Math.max(tem('ArrowDown', 'KeyS'), toques.freio),
      freioDeMao: teclas.has('Space'),
    }

    const onde = localizar(carro)
    const naGrama = Math.abs(onde.lado) > LARGURA / 2 + 0.9
    simular(carro, k, naGrama ? GRAMA : ASFALTO, dt)

    const depois = encostarNaMureta(carro, dt)

    // Cronômetro: a volta só vale depois de passar pela metade da pista
    if (Math.abs(carro.u) > 0.5) valendo = true
    if (valendo) cronometro += dt
    if (depois.s > VOLTA * 0.4 && depois.s < VOLTA * 0.6) meiaVolta = true
    if (meiaVolta && ultimoS > VOLTA * 0.9 && depois.s < VOLTA * 0.1) {
      ultima = cronometro
      melhor = melhor === null ? ultima : Math.min(melhor, ultima)
      cronometro = 0
      meiaVolta = false
    }
    ultimoS = depois.s

    const freando = carro.marcha > 0 ? k.freio > 0 : k.acelerador > 0
    cena.desenhar(carro, volante, anguloMaximo(carro.u), freando, dt)

    el('velocidade').textContent = String(Math.round(Math.abs(carro.u) * 3.6))
    el('marcha').textContent = carro.marcha < 0 ? 'Ré' : `${carro.marcha}ª`
    el('tempo').textContent = tempo(cronometro)
    el('voltas').textContent = ultima === null ? '' : `Última ${tempo(ultima)} · Melhor ${tempo(melhor!)}`
    el('aviso').textContent = naGrama ? 'Na grama' : carro.derrapando ? 'Derrapando' : ''
    roda.style.rotate = `${volante * 100}deg`

    quadros++
    if (agora - desdeFluidez >= 1000) {
      el('fluidez').textContent = `${Math.round((quadros * 1000) / (agora - desdeFluidez))} quadros por segundo`
      quadros = 0
      desdeFluidez = agora
    }
    requestAnimationFrame(quadro)
  }
  requestAnimationFrame(quadro)
}

try {
  iniciar()
} catch (erro) {
  console.error(erro)
  el('falha').hidden = false
}
