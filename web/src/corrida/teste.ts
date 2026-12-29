// Página de teste da corrida: controles, painel e laço do jogo.
import { criarCena } from './cena'
import { criarCorrida, LARGADA, VOLTAS } from './corrida'
import { criarCronometro } from './cronometro'
import type { Comandos } from './fisica'
import { LARGURA, SERRA } from './pista'

const VOLTA = SERRA.volta

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

function tempo(s: number) {
  const m = Math.floor(s / 60)
  return `${m}:${(s - m * 60).toFixed(2).padStart(5, '0').replace('.', ',')}`
}

function iniciar() {
  let toque = window.matchMedia('(pointer: coarse)').matches
  document.body.classList.toggle('toque', toque)
  let corrida = criarCorrida(SERRA)
  const cena = criarCena(el<HTMLCanvasElement>('pista'), toque, corrida.participantes.map((p) => p.cor))
  window.addEventListener('resize', cena.redimensionar)

  const teclas = new Set<string>()
  const toques = { volante: 0, acelerador: 0, freio: 0 }
  let volante = 0
  const voltas = criarCronometro(VOLTA, LARGADA)

  function recomecar() {
    corrida = criarCorrida(SERRA)
    volante = 0
    voltas.recomecar()
    cena.recomecar()
  }

  function trocarCamera() {
    el('camera').textContent = `Câmera: ${cena.trocarCamera()}`
  }
  el('camera').addEventListener('click', trocarCamera)

  const usadas = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyR', 'KeyC']
  // Alguns teclados não informam o código físico da tecla: usa a letra
  const codigo = (e: KeyboardEvent) => e.code || (e.key.length === 1 && e.key !== ' ' ? `Key${e.key.toUpperCase()}` : e.key === ' ' ? 'Space' : e.key)
  window.addEventListener('keydown', (e) => {
    const tecla = codigo(e)
    if (!usadas.includes(tecla)) return
    e.preventDefault()
    if (tecla === 'KeyC') {
      if (!e.repeat) trocarCamera()
    } else if (tecla === 'KeyR') recomecar()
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
  el('denovo').addEventListener('click', recomecar)
  // O botão clicado não fica com o foco, senão o Espaço apertaria ele de novo
  document.addEventListener('click', () => (document.activeElement as HTMLElement | null)?.blur())
  el('telacheia').addEventListener('click', () => {
    void document.documentElement.requestFullscreen?.().catch(() => undefined)
  })
  document.addEventListener('contextmenu', (e) => e.preventDefault())

  // Mapa: o desenho da pista vista de cima, com o carro
  const mapa = el('mapa')
  const xy = Array.from({ length: 200 }, (_, i) => SERRA.ponto((i * VOLTA) / 200)).map((p) => [-p.x, -p.z] as const)
  const [x0, y0] = [Math.min(...xy.map((p) => p[0])) - 50, Math.min(...xy.map((p) => p[1])) - 50]
  const [x1, y1] = [Math.max(...xy.map((p) => p[0])) + 50, Math.max(...xy.map((p) => p[1])) + 50]
  mapa.setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`)
  mapa.querySelector('polygon')!.setAttribute('points', xy.map((p) => p.join(',')).join(' '))
  const pontos = corrida.participantes.map((p) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    c.setAttribute('r', p === corrida.jogador ? '34' : '24')
    c.setAttribute('fill', p === corrida.jogador ? '#22d3ee' : `#${p.cor.toString(16).padStart(6, '0')}`)
    mapa.append(c)
    return c
  })

  let lento = 0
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

    corrida.avancar(k, dt)
    const { jogador, estado } = corrida
    const { carro } = jogador
    const naGrama = Math.abs(jogador.lado) > LARGURA / 2 + 0.9
    if (jogador.chegada === null) voltas.avancar(jogador.s, estado.tempo > 0, dt)
    const v = voltas.estado

    // Antes de desenhar, porque mudar a nitidez apaga a tela
    if (lento >= 3) {
      cena.aliviar()
      lento = 0
    }
    cena.desenhar(corrida.participantes, dt)

    el('velocidade').textContent = String(Math.round(Math.abs(carro.u) * 3.6))
    el('marcha').textContent = carro.marcha < 0 ? 'Ré' : `${carro.marcha}ª`
    el('tempo').textContent = tempo(v.tempo)
    el('numero').textContent = `Volta ${Math.min(v.volta, VOLTAS)} de ${VOLTAS}`
    const lugar = corrida.classificacao().indexOf(jogador) + 1
    el('lugar').textContent = `${lugar}º`
    corrida.participantes.forEach((p, i) => {
      pontos[i]!.setAttribute('cx', String(-p.carro.x))
      pontos[i]!.setAttribute('cy', String(-p.carro.z))
    })
    el('voltas').textContent = v.ultima === null ? '' : `Última ${tempo(v.ultima)} · Melhor ${tempo(v.melhor!)}`
    const chegou = jogador.chegada !== null
    el('contagem').textContent = estado.contagem > 0 ? String(Math.ceil(estado.contagem)) : estado.tempo < 1 ? 'Já!' : ''
    el('fim').hidden = !chegou
    if (chegou) el('resultado').textContent = `${lugar}º lugar em ${tempo(jogador.chegada!)}`
    el('aviso').textContent = chegou ? '' : naGrama ? 'Na grama' : carro.derrapando ? 'Derrapando' : ''
    roda.style.rotate = `${volante * 100}deg`

    quadros++
    if (agora - desdeFluidez >= 1000) {
      const fluidez = Math.round((quadros * 1000) / (agora - desdeFluidez))
      el('fluidez').textContent = `${fluidez} quadros por segundo`
      // Três segundos seguidos abaixo de 45: alivia o desenho
      lento = fluidez < 45 && !document.hidden ? lento + 1 : 0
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
