// Página de teste da corrida: controles, painel e laço do jogo.
import { guardarCampeonato, lerCampeonato, novoCampeonato, PONTOS_DA_ETAPA, tabela } from './campeonato'
import { ESTILOS, type NomeDoEstilo, type Pintura } from './carro3d'
import { CAMERAS, criarCena, DENTRO } from './cena'
import { comecosDeCurva } from './cenario'
import { CIRCUITOS } from './circuitos'
import { criarCorrida, LARGADA, NIVEIS, NOMES, velocidadeSegura, VOLTAS, type Nivel } from './corrida'
import { criarCronometro } from './cronometro'
import type { Comandos } from './fisica'
import { LARGURA, MURETA } from './pista'
import { AJUDAS, curvaEm, dica, guardar, guardarVolta, lerRecordes, pontuar, type Ajuda } from './resultado'
import { criarSom, type Outro, type Som } from './som'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

function tempo(s: number) {
  const m = Math.floor(s / 60)
  return `${m}:${(s - m * 60).toFixed(2).padStart(5, '0').replace('.', ',')}`
}

/** Depois da cor de fábrica de cada modelo. */
const CORES: Pintura[] = [
  { cor: 0x0a5cc8, cor2: 0xe8e8e8, desenho: 1 },
  { cor: 0xb5160f, cor2: 0x15161a, desenho: 0 },
  { cor: 0xe0a010, cor2: 0x15161a, desenho: 2 },
  { cor: 0xdfe2e6, cor2: 0x0b7a3b, desenho: 3 },
  { cor: 0x15171c, cor2: 0xd8590b, desenho: 1 },
  { cor: 0x0c6b3a, cor2: 0xe8e8e8, desenho: 0 },
]
/** Carros dos adversários, na ordem da largada. */
const DELES: { estilo: NomeDoEstilo; pintura: Pintura }[] = [
  { estilo: 'hatch', pintura: { cor: 0xf0c808, cor2: 0x15161a, desenho: 0 } },
  { estilo: 'esportivo', pintura: { cor: 0x1f7a45, cor2: 0xe0a010, desenho: 0 } },
  { estilo: 'gt', pintura: { cor: 0x23262c, cor2: 0xe8e8e8, desenho: 0 } },
  { estilo: 'hatch', pintura: { cor: 0xd9dbe0, cor2: 0xb5160f, desenho: 0 } },
  { estilo: 'gt', pintura: { cor: 0x9c0f16, cor2: 0xe8e8e8, desenho: 0 } },
]
const MODOS = [
  { nome: 'Corrida rápida', texto: 'Três voltas, largando em último.' },
  { nome: 'Com classificação', texto: 'Uma volta sozinho na pista. O seu tempo define a largada.' },
  { nome: 'Campeonato', texto: 'Uma corrida em cada pista, com classificação. Ganha quem somar mais pontos.' },
] as const
const CAMPEONATO = 2

const hexa = (n: number) => `#${n.toString(16).padStart(6, '0')}`

function iniciar() {
  let toque = window.matchMedia('(pointer: coarse)').matches
  document.body.classList.toggle('toque', toque)
  const escolha = { modo: 0, pista: 0, estilo: 0, cor: 0, nivel: 1, ajuda: 1, camera: 0 }
  const estilos = Object.keys(ESTILOS) as NomeDoEstilo[]
  const niveis = Object.keys(NIVEIS) as Nivel[]
  const ajudas = Object.keys(AJUDAS) as Ajuda[]
  let tela: 'menu' | 'corrida' | 'pausa' | 'fim' = 'menu'
  /** O que aconteceu na corrida do jogador, para a tela de chegada. */
  let diario = novoDiario()
  let circuito = CIRCUITOS[0]!
  let curvas: number[] = []
  let corrida = criarCorrida(circuito.pista)
  /** Ordem da largada que saiu da classificação. */
  let grade: string[] | undefined
  /** O que a tela de chegada mostra. */
  let parte: 'grade' | 'corrida' | 'campeonato' = 'corrida'
  const cena = criarCena(el<HTMLCanvasElement>('pista'), toque)
  window.addEventListener('resize', cena.redimensionar)

  const teclas = new Set<string>()
  const toques = { volante: 0, acelerador: 0, freio: 0 }
  let volante = 0
  let voltas = criarCronometro(circuito.pista.volta, LARGADA)

  function novoDiario() {
    return { voltas: [] as number[], limpas: 0, sujou: false, fora: 0, saidas: [] as number[] }
  }

  function abrir(nova: typeof tela) {
    tela = nova
    document.body.dataset['tela'] = nova
    teclas.clear()
  }

  function recomecar() {
    diario = novoDiario()
    corrida = criarCorrida(circuito.pista, niveis[escolha.nivel]!, Math.random, { grade, classificando: escolha.modo > 0 && !grade && tela !== 'menu' })
    volante = 0
    voltas.recomecar()
    cena.recomecar()
  }

  function usarCamera(qual: number) {
    escolha.camera = qual
    cena.usarCamera(qual)
    // De dentro, o painel do carro já mostra velocidade, marcha e pneus
    document.body.classList.toggle('dentro', qual === DENTRO)
    el('camera').textContent = `Câmera: ${CAMERAS[qual]} (C)`
    for (const id of ['nomeDaCamera', 'cameraNaPausa']) el(id).textContent = CAMERAS[qual]!
  }

  function mostrarEscolha() {
    const estilo = estilos[escolha.estilo]!
    const pintura: Pintura = CORES[escolha.cor - 1] ?? { cor: ESTILOS[estilo].cor, cor2: 0, desenho: 0 }
    cena.montarCarros([...DELES, { estilo, pintura }])
    el('estilo').textContent = ESTILOS[estilo].nome
    el('tipo').textContent = ESTILOS[estilo].tipo
    el('cor').style.background = `linear-gradient(135deg, ${hexa(pintura.cor)} 60%, ${hexa(pintura.desenho ? pintura.cor2 : pintura.cor)} 60%)`
    el('nivel').textContent = NIVEIS[niveis[escolha.nivel]!].nome
    const ajuda = AJUDAS[ajudas[escolha.ajuda]!]
    el('ajuda').textContent = ajuda.nome
    el('sobreAjuda').textContent = ajuda.texto
  }

  function mostrarRecordes() {
    const r = lerRecordes(circuito.id)
    el('melhorVolta').textContent = r.volta === null ? 'Sem tempo ainda' : `Melhor volta ${tempo(r.volta)}`
    el('listaRecordes').replaceChildren(
      ...(r.corridas.length ? r.corridas : [null]).map((c, i) => {
        const li = document.createElement('li')
        li.textContent = c ? `${i + 1}. ${c.pontos} pontos · ${c.lugar}º lugar · ${tempo(c.tempo)} · ${NIVEIS[c.nivel].nome}` : 'Nenhuma corrida completa ainda.'
        return li
      }),
    )
  }
  /** Entra na pista: na classificação, se a prova tiver, ou direto na corrida. */
  function correr() {
    abrir('corrida')
    recomecar()
  }
  function comecar() {
    grade = undefined
    if (escolha.modo === CAMPEONATO && !emAndamento()) guardarCampeonato(novoCampeonato(niveis[escolha.nivel]!))
    correr()
  }
  function irParaMenu() {
    abrir('menu')
    grade = undefined
    mostrarModo()
  }

  /** Campeonato que ainda tem etapa para correr. */
  function emAndamento() {
    const c = lerCampeonato()
    return c && c.etapas.length < CIRCUITOS.length ? c : null
  }
  /** Ajusta o menu à prova escolhida: no campeonato, a pista e o nível já estão definidos. */
  function mostrarModo() {
    const noCampeonato = escolha.modo === CAMPEONATO
    const c = noCampeonato ? emAndamento() : null
    const feitas = c?.etapas.length ?? 0
    if (noCampeonato) escolha.pista = feitas
    if (c && feitas > 0) escolha.nivel = niveis.indexOf(c.nivel)
    for (const id of ['pistaAntes', 'pistaDepois']) el<HTMLButtonElement>(id).disabled = noCampeonato
    for (const id of ['nivelAntes', 'nivelDepois']) el<HTMLButtonElement>(id).disabled = feitas > 0
    el('nivel').textContent = NIVEIS[niveis[escolha.nivel]!].nome
    el('modo').textContent = MODOS[escolha.modo]!.nome
    const eu = c && tabela(c, NOMES).findIndex((l) => l.nome === 'Você')
    el('sobreModo').textContent = c && feitas > 0
      ? `Etapa ${feitas + 1} de ${CIRCUITOS.length}. Você está em ${eu! + 1}º, com ${tabela(c, NOMES)[eu!]!.pontos} pontos.`
      : MODOS[escolha.modo]!.texto
    el('largar').textContent = !noCampeonato ? 'Correr' : feitas > 0 ? `Correr a etapa ${feitas + 1}` : 'Começar o campeonato'
    el('zerar').hidden = feitas === 0
    el('zerar').textContent = 'Começar outro campeonato'
    if (circuito === CIRCUITOS[escolha.pista]) {
      recomecar()
      mostrarRecordes()
    } else escolherPista()
  }
  /** Botão principal da tela de chegada: o próximo passo da prova. */
  function seguir() {
    if (parte === 'corrida' && escolha.modo === CAMPEONATO) mostrarCampeonato()
    else if (parte === 'grade') correr()
    else if (parte === 'campeonato') {
      if (!emAndamento()) return irParaMenu()
      // A tela sai da chegada antes, para a pista nova já montar a classificação
      abrir('menu')
      mostrarModo()
      comecar()
    } else comecar()
  }
  function pausar() {
    if (tela === 'corrida') abrir('pausa')
    else if (tela === 'pausa') abrir('corrida')
  }

  function preencher(linhas: { nome: string; valor: string }[]) {
    el('classificacao').replaceChildren(
      ...linhas.map((l, i) => {
        const tr = document.createElement('tr')
        if (l.nome === 'Você') tr.className = 'eu'
        for (const t of [`${i + 1}º`, l.nome, l.valor]) tr.insertCell().textContent = t
        return tr
      }),
    )
  }
  /** Tabela da chegada: quem ainda está correndo aparece sem tempo. */
  const mostrarClassificacao = () =>
    preencher(corrida.classificacao().map((p) => ({ nome: p.nome, valor: p.chegada === null ? 'correndo…' : tempo(p.chegada) })))

  function mostrarFim(qual: typeof parte, titulo: string, botao: string) {
    parte = qual
    document.body.dataset['parte'] = qual
    el('resultado').textContent = titulo
    el('denovo').textContent = botao
    if (tela !== 'fim') abrir('fim')
    el('fim').scrollTop = 0
  }

  function fecharClassificacao(volta: number) {
    corrida.terminar()
    grade = corrida.classificacao().map((p) => p.nome)
    el('nomeDoTempo').textContent = 'Sua volta'
    el('seuTempo').textContent = tempo(volta)
    el('recorde').textContent = guardarVolta(circuito.id, volta) ? 'Volta mais rápida até hoje!' : ''
    mostrarClassificacao()
    mostrarFim('grade', `Larga em ${grade.indexOf('Você') + 1}º`, 'Ir para a corrida')
  }

  function mostrarCampeonato() {
    const c = lerCampeonato()!
    const linhas = tabela(c, NOMES)
    const eu = linhas.findIndex((l) => l.nome === 'Você') + 1
    preencher(linhas.map((l) => ({ nome: l.nome, valor: `${l.pontos} pontos` })))
    const proxima = CIRCUITOS[c.etapas.length]
    if (proxima) mostrarFim('campeonato', `Etapa ${c.etapas.length} de ${CIRCUITOS.length}`, `Próxima: ${proxima.nome}`)
    else mostrarFim('campeonato', eu === 1 ? 'Você é campeão!' : `${eu}º no campeonato`, 'Fechar o campeonato')
  }

  function chegar(total: number) {
    const campeonato = escolha.modo === CAMPEONATO ? emAndamento() : null
    // Os pontos do campeonato dependem de todos chegarem
    if (campeonato) corrida.terminar()
    const lugar = corrida.classificacao().indexOf(corrida.jogador) + 1
    const { desgaste } = corrida.jogador.carro
    diario.voltas.push(total - diario.voltas.reduce((a, b) => a + b, 0))
    if (!diario.sujou) diario.limpas++
    const melhor = Math.min(...diario.voltas)
    const nivel = niveis[escolha.nivel]!
    const pontos = pontuar(lugar, nivel, diario.limpas, ajudas[escolha.ajuda]!)
    const recorde = guardar(circuito.id, { pontos, tempo: total, lugar, nivel }, melhor)
    if (campeonato) guardarCampeonato({ ...campeonato, etapas: [...campeonato.etapas, corrida.classificacao().map((p) => p.nome)] })
    el('nomeDoTempo').textContent = 'Seu tempo'
    el('seuTempo').textContent = tempo(total)
    el('pontos').textContent = campeonato ? `+${PONTOS_DA_ETAPA[lugar - 1]} no campeonato` : `${pontos} pontos`
    el('recorde').textContent = [recorde.pontos && 'Recorde de pontos!', recorde.volta && 'Volta mais rápida até hoje!'].filter(Boolean).join(' ')
    el('suasVoltas').replaceChildren(
      ...diario.voltas.map((v, i) => {
        const d = document.createElement('div')
        d.innerHTML = `<small>${i + 1}ª volta</small><b>${tempo(v)}</b>`
        if (v === melhor) d.className = 'melhor'
        return d
      }),
    )
    el('dica').textContent = dica(diario.saidas, lugar, diario.voltas, desgaste)
    mostrarClassificacao()
    mostrarFim('corrida', `${lugar}º lugar`, campeonato ? 'Ver o campeonato' : 'Correr de novo')
  }
  // Mapa: o desenho da pista vista de cima, com os carros
  const mapa = el('mapa')
  const pontos = corrida.participantes.map((p, i) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    c.setAttribute('r', p === corrida.jogador ? '34' : '24')
    c.setAttribute('fill', p === corrida.jogador ? '#22d3ee' : hexa(DELES[i]!.pintura.cor))
    mapa.append(c)
    return c
  })

  function escolherPista() {
    circuito = CIRCUITOS[escolha.pista]!
    const { pista } = circuito
    curvas = comecosDeCurva(pista).map((c) => c.s)
    voltas = criarCronometro(pista.volta, LARGADA)
    const xy = Array.from({ length: 200 }, (_, i) => pista.ponto((i * pista.volta) / 200)).map((p) => [-p.x, -p.z] as const)
    const [x0, y0] = [Math.min(...xy.map((p) => p[0])) - 50, Math.min(...xy.map((p) => p[1])) - 50]
    const [x1, y1] = [Math.max(...xy.map((p) => p[0])) + 50, Math.max(...xy.map((p) => p[1])) + 50]
    for (const id of ['mapa', 'miniatura']) {
      el(id).setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`)
      el(id).querySelector('polygon')!.setAttribute('points', xy.map((p) => p.join(',')).join(' '))
    }
    el('nomeDaPista').textContent = circuito.nome
    el('sobrePista').textContent = `${(pista.volta / 1000).toFixed(1).replace('.', ',')} km · ${circuito.sobre}`
    cena.montarPista(circuito)
    recomecar()
    mostrarRecordes()
  }

  for (const [id, qual, total, passo] of [
    ['modoAntes', 'modo', MODOS.length, -1], ['modoDepois', 'modo', MODOS.length, 1],
    ['pistaAntes', 'pista', CIRCUITOS.length, -1], ['pistaDepois', 'pista', CIRCUITOS.length, 1],
    ['estiloAntes', 'estilo', estilos.length, -1], ['estiloDepois', 'estilo', estilos.length, 1],
    ['corAntes', 'cor', CORES.length + 1, -1], ['corDepois', 'cor', CORES.length + 1, 1],
    ['ajudaAntes', 'ajuda', ajudas.length, -1], ['ajudaDepois', 'ajuda', ajudas.length, 1],
    ['cameraAntes', 'camera', CAMERAS.length, -1], ['cameraDepois', 'camera', CAMERAS.length, 1],
    ['cameraAntesPausa', 'camera', CAMERAS.length, -1], ['cameraDepoisPausa', 'camera', CAMERAS.length, 1],
    ['nivelAntes', 'nivel', niveis.length, -1], ['nivelDepois', 'nivel', niveis.length, 1],
  ] as const) {
    el(id).addEventListener('click', () => {
      escolha[qual] = (escolha[qual] + passo + total) % total
      if (qual === 'pista') escolherPista()
      else if (qual === 'modo') mostrarModo()
      else if (qual === 'camera') usarCamera(escolha.camera)
      else mostrarEscolha()
    })
  }
  el('largar').addEventListener('click', comecar)
  el('denovo').addEventListener('click', seguir)
  el('recomecar').addEventListener('click', correr)
  el('zerar').addEventListener('click', () => {
    // Pede um segundo toque, para ninguém perder o campeonato sem querer
    if (el('zerar').textContent !== 'Toque de novo para apagar este') {
      el('zerar').textContent = 'Toque de novo para apagar este'
      return
    }
    guardarCampeonato(null)
    mostrarModo()
  })
  for (const id of ['trocar', 'sair']) el(id).addEventListener('click', irParaMenu)
  for (const id of ['pausar', 'continuar']) el(id).addEventListener('click', pausar)
  mostrarEscolha()
  escolherPista()
  mostrarModo()
  usarCamera(0)

  // Som: o navegador só deixa começar depois de um toque ou de uma tecla
  let som: Som | null = null
  let contexto: AudioContext | null = null
  let motorReal = true
  let mudo = false
  try {
    mudo = localStorage.getItem('corrida-realista:mudo') === '1'
  } catch {
    // Sem armazenamento: começa com som
  }
  function acordarSom() {
    if (!contexto) {
      try {
        contexto = new AudioContext()
        som = criarSom(contexto)
        som.motorReal(motorReal)
      } catch {
        return
      }
    }
    if (contexto.state !== 'running' && !document.hidden) void contexto.resume().catch(() => undefined)
  }
  for (const tipo of ['pointerup', 'touchend', 'keydown'] as const) window.addEventListener(tipo, acordarSom)
  const mostrarSom = () => {
    for (const id of ['som', 'somMenu']) el(id).textContent = mudo ? 'Som: não' : 'Som: sim'
  }
  function trocarSom() {
    mudo = !mudo
    mostrarSom()
    try {
      localStorage.setItem('corrida-realista:mudo', mudo ? '1' : '0')
    } catch {
      // Vale só enquanto a página estiver aberta
    }
  }
  for (const id of ['som', 'somMenu']) el(id).addEventListener('click', trocarSom)
  mostrarSom()
  // Gravação de carro de verdade ou motor criado por código, para comparar
  const mostrarMotor = () => {
    el('motorReal').textContent = motorReal ? 'Motor: gravado' : 'Motor: criado'
  }
  el('motorReal').addEventListener('click', () => {
    motorReal = !motorReal
    som?.motorReal(motorReal)
    mostrarMotor()
  })
  mostrarMotor()

  const mostrarImagem = () => {
    el('imagem').textContent = cena.imagemCompleta() ? 'Imagem: completa' : 'Imagem: leve'
  }
  el('imagem').addEventListener('click', () => {
    cena.imagemCompleta(!cena.imagemCompleta())
    mostrarImagem()
  })
  mostrarImagem()
  let contou = 0
  let ultimaBatida = 0

  function tocar(naGrama: boolean) {
    if (!som) return
    const { jogador, participantes, estado } = corrida
    const c = jogador.carro
    som.volume(mudo || tela === 'menu' || tela === 'pausa' ? 0 : tela === 'fim' ? 0.35 : 0.8)
    const outros = new Map<NomeDoEstilo, Outro>()
    for (const [i, p] of participantes.entries()) {
      if (p === jogador || corrida.classificando) continue
      const dx = p.carro.x - c.x
      const dz = p.carro.z - c.z
      const distancia = Math.hypot(dx, dz)
      const { estilo } = DELES[i]!
      if ((outros.get(estilo)?.distancia ?? 90) < distancia) continue
      const o = p.carro
      const [vx, vz] = [o.u * Math.sin(o.direcao) - c.u * Math.sin(c.direcao), o.u * Math.cos(o.direcao) - c.u * Math.cos(c.direcao)]
      outros.set(estilo, {
        estilo,
        distancia,
        lado: (dz * Math.sin(c.direcao) - dx * Math.cos(c.direcao)) / Math.max(distancia, 4),
        rpm: estado.contagem > 0 ? 1100 : o.rpm,
        forca: o.troca > 0 ? 0.1 : p.comandos.acelerador,
        chegando: -(vx * dx + vz * dz) / Math.max(distancia, 1),
      })
    }
    const k = jogador.comandos
    const motor = c.marcha < 0 ? k.freio : k.acelerador
    const largando = estado.contagem > 0
    som.atualizar({
      // Parado na largada, acelerar faz o motor roncar
      rpm: largando ? 1100 + 3600 * Math.max(teclas.has('ArrowUp') || teclas.has('KeyW') ? 1 : 0, toques.acelerador) : c.rpm,
      forca: c.troca > 0 ? 0.1 : motor,
      u: c.u,
      derrapando: c.derrapando,
      freando: c.marcha > 0 && k.freio > 0.5,
      naGrama,
      chovendo: circuito.tema.chuva,
      raspando: Math.abs(jogador.lado) > MURETA - 0.1,
      estilo: estilos[escolha.estilo]!,
      trocando: c.troca > 0,
      vacuo: c.vacuo,
      dentro: escolha.camera === DENTRO,
      outros: [...outros.values()],
    })
    if (tela !== 'corrida') return
    const agora = performance.now()
    if (jogador.impacto > 0.8 && agora - ultimaBatida > 180) {
      som.bater(jogador.impacto)
      ultimaBatida = agora
    }
    const conta = Math.ceil(estado.contagem)
    if (conta !== contou) som.bipe(conta === 0)
    contou = conta
  }

  // Arrastar com o mouse ou o dedo gira o carro; a rodinha aproxima
  const pista = el('pista')
  pista.addEventListener('pointerdown', (e) => {
    if (tela === 'menu' || tela === 'fim') pista.setPointerCapture(e.pointerId)
  })
  pista.addEventListener('pointermove', (e) => {
    if (e.isPrimary && pista.hasPointerCapture(e.pointerId)) cena.girar(e.movementX, e.movementY)
  })
  pista.addEventListener('wheel', (e) => {
    if (tela === 'menu' || tela === 'fim') cena.aproximar(e.deltaY)
  }, { passive: true })

  el('camera').addEventListener('click', () => usarCamera((escolha.camera + 1) % CAMERAS.length))

  const usadas = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyR', 'KeyC', 'KeyP', 'KeyM', 'Escape']
  // Alguns teclados não informam o código físico da tecla: usa a letra
  const codigo = (e: KeyboardEvent) => e.code || (e.key.length === 1 && e.key !== ' ' ? `Key${e.key.toUpperCase()}` : e.key === ' ' ? 'Space' : e.key)
  window.addEventListener('keydown', (e) => {
    const tecla = codigo(e)
    if (tela !== 'corrida') {
      if (tecla === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        if (tela === 'pausa') pausar()
        else if (tela === 'fim') seguir()
        else comecar()
      } else if (tela === 'pausa' && !e.repeat && (tecla === 'Escape' || tecla === 'KeyP')) pausar()
      return
    }
    const numero = Number(/^(?:Digit|Numpad)(\d)$/.exec(tecla)?.[1] ?? 0)
    if (numero > 0 && numero <= CAMERAS.length) {
      usarCamera(numero - 1)
      return
    }
    if (!usadas.includes(tecla)) return
    e.preventDefault()
    if (tecla === 'KeyC') {
      if (!e.repeat) usarCamera((escolha.camera + 1) % CAMERAS.length)
    } else if (tecla === 'KeyM') {
      if (!e.repeat) trocarSom()
    } else if (tecla === 'Escape' || tecla === 'KeyP') {
      if (!e.repeat) pausar()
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
  // O botão clicado não fica com o foco, senão o Espaço apertaria ele de novo
  document.addEventListener('click', () => (document.activeElement as HTMLElement | null)?.blur())
  el('telacheia').addEventListener('click', () => {
    void document.documentElement.requestFullscreen?.().catch(() => undefined)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && tela === 'corrida') pausar()
    if (document.hidden) void contexto?.suspend()
    else if (contexto) acordarSom()
  })
  document.addEventListener('contextmenu', (e) => e.preventDefault())

  const barra = el('pneus').querySelector('u')!
  let noVacuo = false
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

    // Freio automático do modo Iniciante: segura o carro antes da curva
    const ajuda = AJUDAS[ajudas[escolha.ajuda]!]
    if (ajuda.freio && corrida.jogador.carro.u > 10) {
      const sobra = corrida.jogador.carro.u - velocidadeSegura(circuito.pista, corrida.jogador.s, 0.85)
      if (sobra > 0) k.acelerador = 0
      if (sobra > 1) k.freio = Math.max(k.freio, limitar(sobra / 4, 0, 1))
    }
    const chegadas = corrida.participantes.filter((p) => p.chegada !== null).length
    if (tela === 'corrida' || tela === 'fim') corrida.avancar(k, dt)
    const { jogador, estado } = corrida
    const { carro } = jogador
    const naGrama = Math.abs(jogador.lado) > LARGURA / 2 + 0.9
    if (tela === 'corrida') {
      const eraVolta = voltas.estado.volta
      if (jogador.chegada === null && estado.tempo > 0 && !corrida.classificando) voltas.avancar(jogador.s, true, dt)
      // Só conta como saída quem fica fora do asfalto por um instante
      const antesFora = diario.fora
      diario.fora = naGrama ? diario.fora + dt : 0
      if (antesFora < 0.3 && diario.fora >= 0.3) {
        diario.sujou = true
        diario.saidas.push(curvaEm(jogador.s, curvas, circuito.pista.volta))
      }
      if (jogador.chegada !== null) (corrida.classificando ? fecharClassificacao : chegar)(jogador.chegada)
      else if (voltas.estado.volta > eraVolta) {
        diario.voltas.push(voltas.estado.ultima!)
        if (!diario.sujou) diario.limpas++
        diario.sujou = false
      }
    } else if (tela === 'fim' && parte === 'corrida' && corrida.participantes.filter((p) => p.chegada !== null).length > chegadas) mostrarClassificacao()
    const v = voltas.estado
    tocar(naGrama)

    // Antes de desenhar, porque mudar a nitidez apaga a tela
    if (lento >= 3) {
      cena.aliviar()
      mostrarImagem()
      lento = 0
    }
    cena.desenhar(corrida.participantes, tela === 'pausa' ? 0 : dt, tela === 'menu' ? 'menu' : tela === 'fim' ? 'chegada' : 'corrida', ajuda.linha, corrida.classificando)

    el('velocidade').textContent = String(Math.round(Math.abs(carro.u) * 3.6))
    el('marcha').textContent = carro.marcha < 0 ? 'Ré' : `${carro.marcha}ª`
    const sozinho = corrida.classificando
    el('tempo').textContent = tempo(sozinho ? (jogador.abriu === null ? 0 : estado.tempo - jogador.abriu) : v.tempo)
    el('numero').textContent = !sozinho ? `Volta ${Math.min(v.volta, VOLTAS)} de ${VOLTAS}` : jogador.abriu === null ? 'Embale até a linha' : 'Volta valendo'
    el('lugar').hidden = sozinho
    const pneus = 1 - carro.desgaste
    barra.style.width = `${pneus * 100}%`
    barra.style.background = pneus > 0.6 ? '#4ade80' : pneus > 0.3 ? '#fbbf24' : '#f87171'
    const lugar = corrida.classificacao().indexOf(jogador) + 1
    el('lugar').textContent = `${lugar}º`
    corrida.participantes.forEach((p, i) => {
      pontos[i]!.style.display = sozinho && p !== jogador ? 'none' : ''
      pontos[i]!.setAttribute('cx', String(-p.carro.x))
      pontos[i]!.setAttribute('cy', String(-p.carro.z))
    })
    el('voltas').textContent = v.ultima === null ? '' : `Última ${tempo(v.ultima)} · Melhor ${tempo(v.melhor!)}`
    el('contagem').textContent = tela !== 'corrida' ? '' : estado.contagem > 0 ? String(Math.ceil(estado.contagem)) : estado.tempo < 1 ? 'Já!' : ''
    // Aparece com folga e some com folga, para o aviso não piscar
    noVacuo = carro.vacuo > (noVacuo ? 0.2 : 0.45)
    el('aviso').textContent = naGrama ? 'Na grama' : carro.derrapando ? 'Derrapando' : noVacuo ? 'No vácuo' : ''
    el('aviso').classList.toggle('vacuo', !naGrama && !carro.derrapando)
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
