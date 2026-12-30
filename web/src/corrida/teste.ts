// Página de teste da corrida: controles, painel e laço do jogo.
import { guardarCampeonato, lerCampeonato, novoCampeonato, PONTOS_DA_ETAPA, tabela } from './campeonato'
import { deFabrica, ESTILOS, type NomeDoEstilo, type Pintura } from './carro3d'
import { CAMERAS, criarCena, DENTRO, TV } from './cena'
import { BOXES, foraDoAsfalto, naFaixa, perto, TROCA } from './boxes'
import { CIRCUITOS, comClima } from './circuitos'
import type { Chuva } from './clima'
import { criarPainel } from './painel'
import { COR_DO_PNEU, estadoDoPneu } from './pneu'
import { CASTIGO, COMPLETOS, criarCorrida, LARGADA, NIVEIS, NOMES, velocidadeSegura, VOLTAS_LONGA, type Nivel } from './corrida'
import { criarCronometro } from './cronometro'
import { comecosDeCurva } from './curvas'
import { JEITOS, pneuAgora, RPM_MAX, trocarMarcha, type Carro, type Comandos, type Jeito } from './fisica'
import { guardarFoto } from './guardarFoto'
import { MURETA } from './pista'
import { AJUDAS, curvaEm, dica, guardar, guardarVolta, lerRecordes, pontuar, type Ajuda } from './resultado'
import { criarGravacao } from './replay'
import { comprarCarro, faltaParaCarro, faltaParaServico, guardarCarreira, lerCarreira, melhorar, OFICINA, pintar, PRECO_DA_PINTURA, precoDoServico, premio, premioDoCampeonato, preparar, receber, VENDA, type Carreira, type Falta, type Servico } from './carreira'
import { corridasAntigas, criarMenu } from './menu'
import { comCorrida, guardarPerfil, lerPerfil, nivelDe } from './perfil'
import { criarSonsDoMenu, type ToqueDoMenu } from './sonsDoMenu'
import { criarSom, type Outro, type Som } from './som'

/** Verdadeiro só na versão com endereço próprio, que fala com o Firebase. */
declare const COM_NUVEM: boolean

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
  { estilo: 'seda', pintura: { cor: 0x23262c, cor2: 0xe8e8e8, desenho: 0 } },
  { estilo: 'suv', pintura: { cor: 0xd9dbe0, cor2: 0xb5160f, desenho: 0 } },
  { estilo: 'gt', pintura: { cor: 0x9c0f16, cor2: 0xe8e8e8, desenho: 0 } },
]
/** Quem corre de protótipo enfrenta só protótipos: os outros carros ficariam para trás. */
const DA_GALAXIA: typeof DELES = [
  { cor: 0xf0c808, cor2: 0x15161a, desenho: 2 },
  { cor: 0x1f7a45, cor2: 0xe0a010, desenho: 1 },
  { cor: 0x23262c, cor2: 0x22a7d8, desenho: 2 },
  { cor: 0xd9dbe0, cor2: 0xb5160f, desenho: 1 },
  { cor: 0x9c0f16, cor2: 0xe8e8e8, desenho: 2 },
].map((p) => ({ estilo: 'prototipo', pintura: p as Pintura }))
const MODOS = [
  { nome: 'Corrida rápida', texto: 'Três voltas, largando em último.' },
  { nome: 'Com classificação', texto: 'Uma volta sozinho na pista. O seu tempo define a largada.' },
  { nome: 'Campeonato', texto: 'Uma corrida em cada pista, com classificação. Ganha quem somar mais pontos.' },
  { nome: 'Corrida longa', texto: `${VOLTAS_LONGA} voltas. O pneu gasta mais e é preciso parar uma vez nos boxes, à direita da reta. Sem parada, 30 segundos a mais.` },
] as const
const CAMPEONATO = 2
const LONGA = 3

/** Câmeras do replay: a de TV primeiro. */
const CAMERAS_DO_REPLAY = [{ nome: 'TV', qual: TV }, ...CAMERAS.map((nome, qual) => ({ nome, qual }))]
const RITMOS = [
  { nome: 'normal', vezes: 1 },
  { nome: 'lenta', vezes: 0.4 },
  { nome: 'bem lenta', vezes: 0.15 },
] as const
/** Segundos gravados depois da chegada. */
const DEPOIS_DA_CHEGADA = 6

const hexa = (n: number) => `#${n.toString(16).padStart(6, '0')}`

/** Barrinhas do menu: quanto cada carro tem de reta, arranque, curva e freio. */
function mostrarJeito(j: Jeito) {
  const medidas = { reta: (j.marchas.at(-1)! - 52) / 15, arranque: (j.potencia / j.massa - 160) / 48, curva: (j.curva - 0.88) / 0.2, freio: (j.freio - 0.86) / 0.22 }
  for (const [nome, v] of Object.entries(medidas)) el(nome).style.width = `${Math.round(limitar(v, 0.08, 1) * 100)}%`
}

const creditos = (n: number) => `${n.toLocaleString('pt-BR')} cr`

function iniciar() {
  let toque = window.matchMedia('(pointer: coarse)').matches
  document.body.classList.toggle('toque', toque)
  const escolha = { modo: 0, pista: 0, clima: 2, estilo: 0, cor: 0, nivel: 1, ajuda: 1, camera: 0, cambio: lerCambio() }
  const estilos = Object.keys(VENDA) as NomeDoEstilo[]
  const deles = () => (estilos[escolha.estilo] === 'prototipo' ? DA_GALAXIA : DELES)
  const niveis = Object.keys(NIVEIS) as Nivel[]
  const ajudas = Object.keys(AJUDAS) as Ajuda[]
  /** Volta de teste com um carro que ainda não é seu: anda igual, mas não paga prêmio. */
  let emTeste = false
  let tela: 'menu' | 'corrida' | 'pausa' | 'fim' | 'replay' | 'foto' = 'menu'
  /** O que aconteceu na corrida do jogador, para a tela de chegada. */
  let diario = novoDiario()
  let circuito = CIRCUITOS[0]!
  let curvas: number[] = []
  let corrida = criarCorrida(circuito.pista)
  let gravacao = criarGravacao(corrida.participantes.length)
  const rep = { t: 0, tocando: true, ritmo: 0, camera: 0, foco: 0, origem: 'fim' as 'fim' | 'pausa', lista: corrida.participantes }
  /** Tela de onde o modo foto foi aberto. */
  let antesDaFoto: 'pausa' | 'replay' = 'pausa'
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

  function lerCambio() {
    try {
      return localStorage.getItem('corrida-realista:manual') === '1' ? 1 : 0
    } catch {
      return 0
    }
  }
  function mostrarCambio() {
    const manual = escolha.cambio === 1
    corrida.jogador.carro.manual = manual && !corrida.jogador.piloto
    document.body.classList.toggle('manual', manual)
    el('cambio').textContent = manual ? 'Manual' : 'Automática'
    el('sobreCambio').textContent = !manual ? 'O carro troca sozinho.' : toque ? 'Toque em + com as luzes verdes: a troca sai perfeita e o carro ganha força.' : 'E sobe e Q desce. Troque com as luzes verdes: sai perfeita e o carro ganha força.'
    try {
      localStorage.setItem('corrida-realista:manual', manual ? '1' : '0')
    } catch {
      // Vale só enquanto a página estiver aberta
    }
  }
  /** Trocas perfeitas seguidas. */
  let sequencia = 0
  let apagar = 0
  function trocar(sentido: 1 | -1) {
    if (tela !== 'corrida' || corrida.estado.contagem > 0) return
    const como = trocarMarcha(corrida.jogador.carro, sentido)
    if (como === null || como === 'desceu') return
    if (como !== 'giro alto') sequencia = como === 'perfeita' ? sequencia + 1 : 0
    if (como === 'perfeita') som?.engate()
    const aviso = el('troca')
    aviso.textContent = { perfeita: sequencia > 1 ? `Troca perfeita! ${sequencia} seguidas` : 'Troca perfeita!', cedo: 'Cedo demais', tarde: 'Tarde demais', 'giro alto': 'Rápido demais para reduzir' }[como]
    aviso.style.color = como === 'perfeita' ? '#4ade80' : '#fbbf24'
    aviso.classList.add('viva')
    clearTimeout(apagar)
    apagar = window.setTimeout(() => aviso.classList.remove('viva'), 800)
  }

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
    corrida = criarCorrida(circuito.pista, niveis[escolha.nivel]!, Math.random, { grade, classificando: (escolha.modo === 1 || escolha.modo === CAMPEONATO) && !grade && tela !== 'menu', longa: escolha.modo === LONGA, jeitos: [...deles().map((d) => JEITOS[d.estilo]), meuJeito()] })
    gravacao = criarGravacao(corrida.participantes.length)
    volante = 0
    voltas.recomecar()
    cena.recomecar()
    sequencia = 0
    mostrarCambio()
  }

  function usarCamera(qual: number) {
    escolha.camera = qual
    cena.usarCamera(qual)
    // De dentro, o painel do carro já mostra velocidade, marcha e pneus
    document.body.classList.toggle('dentro', qual === DENTRO)
    el('camera').textContent = `Câmera: ${CAMERAS[qual]} (C)`
    for (const id of ['nomeDaCamera', 'cameraNaPausa']) el(id).textContent = CAMERAS[qual]!
  }

  const meuJeito = () => preparar(JEITOS[estilos[escolha.estilo]!], lerCarreira().carros[estilos[escolha.estilo]!])
  const meuNivel = () => nivelDe(lerPerfil().pontos).nivel
  const carreira = () => lerCarreira(lerPerfil().pontos)

  /** Volta ao carro e à pintura que são do jogador, quando ele sai da garagem sem comprar. */
  function usarOMeu() {
    const c = carreira()
    const [estilo, cor] = [estilos.indexOf(c.atual), c.carros[c.atual]!.pintura]
    if (escolha.estilo === estilo && escolha.cor === cor) return
    Object.assign(escolha, { estilo, cor })
    mostrarEscolha()
  }
  function mostrarSaldo() {
    for (const e of document.querySelectorAll('.saldo')) e.textContent = creditos(carreira().creditos)
  }
  const oQueFalta = (f: NonNullable<Falta>) => ('nivel' in f ? `Libera no nível ${f.nivel}` : `Faltam ${creditos(f.creditos)}`)
  /** Preço no botão; quando não dá, o botão diz o que falta e fica apagado. */
  function vender(botao: HTMLElement, texto: string, falta: Falta) {
    botao.textContent = falta ? oQueFalta(falta) : texto
    botao.setAttribute('aria-disabled', String(falta !== null))
  }
  function mostrarGaragem() {
    const estilo = estilos[escolha.estilo]!
    const c = carreira()
    const meu = c.carros[estilo]
    mostrarSaldo()
    el('dono').textContent = meu ? 'Seu carro' : creditos(VENDA[estilo].preco)
    el('oficina').hidden = !meu
    el('loja').hidden = !!meu
    el('pintar').hidden = !meu || meu.pinturas.includes(escolha.cor)
    if (!meu) return vender(el('comprarCarro'), `Comprar por ${creditos(VENDA[estilo].preco)}`, faltaParaCarro(c, estilo, meuNivel()))
    vender(el('pintar'), `Pintar por ${creditos(PRECO_DA_PINTURA)}`, c.creditos < PRECO_DA_PINTURA ? { creditos: PRECO_DA_PINTURA - c.creditos } : null)
    for (const qual of Object.keys(OFICINA) as Servico[]) {
      const linha = el(`servico-${qual}`)
      const preco = precoDoServico(meu, qual)
      linha.querySelectorAll('i').forEach((i, n) => i.classList.toggle('feito', n < meu[qual]))
      vender(linha.querySelector('button')!, preco ? creditos(preco) : 'No máximo', preco ? faltaParaServico(c, estilo, qual, meuNivel()) : null)
      linha.querySelector('button')!.disabled = preco === null
    }
  }
  /** Compra só se mudou alguma coisa; senão, o botão balança. */
  function comprar(botao: HTMLElement, depois: Carreira) {
    if (depois === carreira()) {
      botao.classList.remove('nega')
      void botao.offsetWidth
      botao.classList.add('nega')
      return
    }
    guardarCarreira(depois)
    if (!mudo && contexto?.state === 'running') tocarNoMenu?.('comprar')
    mostrarEscolha()
  }

  function mostrarEscolha() {
    const estilo = estilos[escolha.estilo]!
    const pintura: Pintura = CORES[escolha.cor - 1] ?? deFabrica(estilo)
    cena.montarCarros([...deles(), { estilo, pintura }])
    document.querySelectorAll('#mapa circle').forEach((c, i) => deles()[i] && c.setAttribute('fill', hexa(deles()[i]!.pintura.cor)))
    el('estilo').textContent = ESTILOS[estilo].nome
    el('qualCarro').textContent = `${escolha.estilo + 1} de ${estilos.length}`
    el('tipo').textContent = `${ESTILOS[estilo].marca} · ${ESTILOS[estilo].tipo} · classe ${ESTILOS[estilo].classe}`
    mostrarJeito(meuJeito())
    mostrarGaragem()
    el('sobreJeito').textContent = ESTILOS[estilo].jeito
    el('cor').style.background = `linear-gradient(135deg, ${hexa(pintura.cor)} 60%, ${hexa(pintura.desenho ? pintura.cor2 : pintura.cor)} 60%)`
    el('nivel').textContent = NIVEIS[niveis[escolha.nivel]!].nome
    const ajuda = AJUDAS[ajudas[escolha.ajuda]!]
    el('ajuda').textContent = ajuda.nome
    el('sobreAjuda').textContent = ajuda.texto
  }

  /** A pista escolhida, no clima escolhido. No campeonato a chuva é sempre a média. */
  const qualCircuito = () => comClima(CIRCUITOS[escolha.pista]!, escolha.modo === CAMPEONATO ? 2 : (escolha.clima as Chuva))

  /** A corrida longa tem recordes só dela. */
  const idDoRecorde = () => (circuito.recorde ?? circuito.id) + (escolha.modo === LONGA ? '-longa' : '')

  function mostrarRecordes() {
    const r = lerRecordes(idDoRecorde())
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
    menu.abrir('inicio')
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
    for (const id of ['nivelAntes', 'nivelDepois']) el<HTMLButtonElement>(id).disabled = feitas > 0
    el('nivel').textContent = NIVEIS[niveis[escolha.nivel]!].nome
    const eu = c && tabela(c, NOMES).findIndex((l) => l.nome === 'Você')
    el('sobreModo').textContent = c && feitas > 0
      ? `Etapa ${feitas + 1} de ${CIRCUITOS.length}. Você está em ${eu! + 1}º, com ${tabela(c, NOMES)[eu!]!.pontos} pontos.`
      : MODOS[escolha.modo]!.texto
    el('largar').textContent = !noCampeonato ? 'Largar' : feitas > 0 ? `Correr a etapa ${feitas + 1}` : 'Começar'
    el('zerar').hidden = feitas === 0
    el('zerar').textContent = 'Começar outro campeonato'
    if (circuito === qualCircuito()) {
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
  function registrar() {
    const { jogador, estado, participantes } = corrida
    if (corrida.classificando || estado.tempo <= 0) return
    if (jogador.chegada !== null && estado.tempo - jogador.chegada > DEPOIS_DA_CHEGADA) return
    gravacao.gravar(estado.tempo, participantes, corrida.classificacao().indexOf(jogador) + 1)
  }

  function abrirReplay(origem: typeof rep.origem) {
    if (gravacao.fim() < 1) return
    Object.assign(rep, { t: 0, tocando: true, ritmo: 0, foco: corrida.participantes.length - 1, origem, lista: gravacao.bonecos(corrida.participantes) })
    const linha = el<HTMLInputElement>('linhaDoTempo')
    linha.max = String(gravacao.fim())
    el('lances').replaceChildren(
      ...gravacao.lances.map((l) => {
        const i = document.createElement('i')
        i.className = l.tipo
        i.style.left = `${(l.t / gravacao.fim()) * 100}%`
        return i
      }),
    )
    el('proximoLance').hidden = gravacao.lances.length === 0
    abrir('replay')
    filmarCom(0)
    seguirCarro(rep.foco)
    irPara(0)
  }
  function filmarCom(camera: number) {
    rep.camera = camera
    cena.usarCamera(CAMERAS_DO_REPLAY[camera]!.qual)
    mostrarReplay()
  }
  function seguirCarro(qual: number) {
    rep.foco = qual
    cena.seguir(qual)
    mostrarReplay()
  }
  /** Pula para outro momento: some com fumaça e marcas do momento antigo. */
  function irPara(t: number) {
    rep.t = limitar(t, 0, gravacao.fim())
    gravacao.ler(rep.t, rep.lista)
    cena.recomecar()
  }
  function tocarOuParar() {
    // No fim, tocar de novo volta ao começo
    if (!rep.tocando && rep.t >= gravacao.fim()) irPara(0)
    rep.tocando = !rep.tocando
    mostrarReplay()
  }
  function proximoLance() {
    // Começa três segundos antes, para dar tempo de ver acontecer
    const l = gravacao.lances.find((x) => x.t - 3 > rep.t + 0.5) ?? gravacao.lances[0]
    if (!l) return
    irPara(l.t - 3)
    rep.tocando = true
    mostrarReplay()
  }
  function mostrarReplay() {
    el('tocar').textContent = rep.tocando ? 'Pausar' : 'Tocar'
    el('ritmo').textContent = `Velocidade: ${RITMOS[rep.ritmo]!.nome}`
    el('cameraDoReplay').textContent = `Câmera: ${CAMERAS_DO_REPLAY[rep.camera]!.nome}`
    el('carroDoReplay').textContent = `Carro: ${rep.lista[rep.foco]!.nome}`
  }
  function sairDoReplay() {
    cena.seguir(corrida.participantes.length - 1)
    cena.recomecar()
    usarCamera(escolha.camera)
    abrir(rep.origem)
  }

  function abrirFoto() {
    if (tela !== 'pausa' && tela !== 'replay') return
    antesDaFoto = tela
    rep.tocando = false
    cena.prepararFoto()
    for (const id of ['lente', 'inclina', 'desfoque'] as const) el<HTMLInputElement>(id).value = String({ lente: 55, inclina: 0, desfoque: 0 }[id])
    el('avisoDaFoto').textContent = ''
    abrir('foto')
  }
  function sairDaFoto() {
    document.body.classList.remove('limpa')
    el('revelada').hidden = true
    abrir(antesDaFoto)
    if (antesDaFoto === 'replay') mostrarReplay()
  }
  async function tirarFoto() {
    el('avisoDaFoto').textContent = 'Revelando a foto…'
    el<HTMLButtonElement>('guardarFoto').disabled = true
    // Deixa o aviso aparecer antes do trabalho pesado
    await new Promise((ok) => setTimeout(ok, 60))
    const foto = await cena.fotografar()
    const fim = foto && (await guardarFoto(foto, `gp-orbita-${circuito.id}-${Date.now() % 1e6}.jpg`))
    el<HTMLButtonElement>('guardarFoto').disabled = false
    el('avisoDaFoto').textContent = fim === 'guardada' ? 'Foto guardada.' : fim === 'mostrar' ? '' : 'A foto não foi guardada.'
    if (fim !== 'mostrar' || !foto) return
    const imagem = el('revelada').querySelector('img')!
    URL.revokeObjectURL(imagem.src)
    imagem.src = URL.createObjectURL(foto)
    el('revelada').hidden = false
  }
  /** Teclas do modo foto: andam com o alvo da câmera pelo chão e para cima. */
  function moverFoto(dt: number) {
    const tem = (...c: string[]) => (c.some((t) => teclas.has(t)) ? 1 : 0)
    const f = cena.foto
    const [frente, lado, sobe] = [tem('KeyW', 'ArrowUp') - tem('KeyS', 'ArrowDown'), tem('KeyD', 'ArrowRight') - tem('KeyA', 'ArrowLeft'), tem('KeyE') - tem('KeyQ')]
    if (!frente && !lado && !sobe) return
    const passo = dt * 2.5
    f.x = limitar(f.x + (-Math.sin(f.giro) * frente + Math.cos(f.giro) * lado) * passo, -12, 12)
    f.z = limitar(f.z + (-Math.cos(f.giro) * frente - Math.sin(f.giro) * lado) * passo, -12, 12)
    f.y = limitar(f.y + sobe * passo, -0.5, 6)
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
        for (const t of [`${i + 1}º`, l.nome === 'Você' ? lerPerfil().nome || 'Você' : (COMPLETOS[l.nome] ?? l.nome), l.valor]) tr.insertCell().textContent = t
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
    el('verReplay').hidden = qual !== 'corrida' || gravacao.fim() < 1
    el('denovo').textContent = botao
    if (tela !== 'fim') abrir('fim')
    el('fim').scrollTop = 0
  }

  function fecharClassificacao(volta: number) {
    corrida.terminar()
    grade = corrida.classificacao().map((p) => p.nome)
    el('nomeDoTempo').textContent = 'Sua volta'
    el('seuTempo').textContent = tempo(volta)
    el('recorde').textContent = guardarVolta(circuito.recorde ?? circuito.id, volta) ? 'Volta mais rápida até hoje!' : ''
    el('premio').textContent = ''
    mostrarClassificacao()
    mostrarFim('grade', `Larga em ${grade.indexOf('Você') + 1}º`, 'Ir para a corrida')
  }

  function mostrarCampeonato() {
    const c = lerCampeonato()!
    const linhas = tabela(c, NOMES)
    const eu = linhas.findIndex((l) => l.nome === 'Você') + 1
    preencher(linhas.map((l) => ({ nome: l.nome, valor: `${l.pontos} pontos` })))
    const proxima = CIRCUITOS[c.etapas.length]
    el('premio').textContent = ''
    if (proxima) mostrarFim('campeonato', `Etapa ${c.etapas.length} de ${CIRCUITOS.length}`, `Próxima: ${proxima.nome}`)
    else {
      const ganhou = premioDoCampeonato(eu, c.nivel)
      guardarCarreira(receber(carreira(), ganhou))
      el('premio').textContent = `+${creditos(ganhou)} pelo campeonato`
      if (eu === 1) guardarPerfil({ ...lerPerfil(), titulos: lerPerfil().titulos + 1 })
      mostrarFim('campeonato', eu === 1 ? 'Você é campeão!' : `${eu}º no campeonato`, 'Fechar o campeonato')
    }
  }

  function chegar(total: number) {
    const campeonato = escolha.modo === CAMPEONATO ? emAndamento() : null
    // Os pontos do campeonato dependem de todos chegarem
    const semParada = corrida.longa && corrida.jogador.paradas === 0
    if (campeonato || semParada) corrida.terminar(registrar)
    const lugar = corrida.classificacao().indexOf(corrida.jogador) + 1
    const { desgaste } = corrida.jogador.carro
    diario.voltas.push(total - (semParada ? CASTIGO : 0) - diario.voltas.reduce((a, b) => a + b, 0))
    if (!diario.sujou) diario.limpas++
    const melhor = Math.min(...diario.voltas)
    const nivel = niveis[escolha.nivel]!
    const pontos = pontuar(lugar, nivel, diario.limpas, ajudas[escolha.ajuda]!)
    const recorde = guardar(idDoRecorde(), { pontos, tempo: total, lugar, nivel }, melhor)
    const ganhou = emTeste ? 0 : premio(lugar, nivel, diario.limpas, corrida.longa)
    guardarCarreira(receber(carreira(), ganhou))
    el('premio').textContent = emTeste ? 'Volta de teste: compre o carro para ganhar prêmios.' : `+${creditos(ganhou)}`
    const antes = lerPerfil()
    const depois = guardarPerfil(comCorrida(antes, lugar, pontos))
    const subiu = nivelDe(depois.pontos).nivel
    if (campeonato) guardarCampeonato({ ...campeonato, etapas: [...campeonato.etapas, corrida.classificacao().map((p) => p.nome)] })
    el('nomeDoTempo').textContent = 'Seu tempo'
    el('seuTempo').textContent = tempo(total)
    el('pontos').textContent = campeonato ? `+${PONTOS_DA_ETAPA[lugar - 1]} no campeonato` : `${pontos} pontos`
    el('recorde').textContent = [recorde.pontos && 'Recorde de pontos!', recorde.volta && 'Volta mais rápida até hoje!', subiu > nivelDe(antes.pontos).nivel && `Você subiu para o nível ${subiu}!`].filter(Boolean).join(' ')
    el('suasVoltas').replaceChildren(
      ...diario.voltas.map((v, i) => {
        const d = document.createElement('div')
        d.innerHTML = `<small>${i + 1}ª volta</small><b>${tempo(v)}</b>`
        if (v === melhor) d.className = 'melhor'
        return d
      }),
    )
    el('dica').textContent = dica(diario.saidas, lugar, diario.voltas, desgaste, semParada)
    mostrarClassificacao()
    mostrarFim('corrida', `${lugar}º lugar`, campeonato ? 'Ver o campeonato' : 'Correr de novo')
  }
  // Mapa: o desenho da pista vista de cima, com os carros
  const mapa = el('mapa')
  const pontos = corrida.participantes.map((p, i) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    c.setAttribute('r', p === corrida.jogador ? '34' : '24')
    c.setAttribute('fill', p === corrida.jogador ? '#22d3ee' : hexa(deles()[i]!.pintura.cor))
    mapa.append(c)
    return c
  })

  function escolherPista() {
    circuito = qualCircuito()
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
    el('sobrePista').textContent = `${circuito.terra} · ${(pista.volta / 1000).toFixed(1).replace('.', ',')} km · ${circuito.sobre}`
    cena.montarPista(circuito)
    recomecar()
    mostrarRecordes()
  }

  for (const [id, qual, total, passo] of [
    ['estiloAntes', 'estilo', estilos.length, -1], ['estiloDepois', 'estilo', estilos.length, 1],
    ['corAntes', 'cor', CORES.length + 1, -1], ['corDepois', 'cor', CORES.length + 1, 1],
    ['ajudaAntes', 'ajuda', ajudas.length, -1], ['ajudaDepois', 'ajuda', ajudas.length, 1],
    ['cameraAntes', 'camera', CAMERAS.length, -1], ['cameraDepois', 'camera', CAMERAS.length, 1],
    ['cameraAntesPausa', 'camera', CAMERAS.length, -1], ['cameraDepoisPausa', 'camera', CAMERAS.length, 1],
    ['cambioAntes', 'cambio', 2, -1], ['cambioDepois', 'cambio', 2, 1],
    ['nivelAntes', 'nivel', niveis.length, -1], ['nivelDepois', 'nivel', niveis.length, 1],
  ] as const) {
    el(id).addEventListener('click', () => {
      escolha[qual] = (escolha[qual] + passo + total) % total
      if (qual === 'camera') usarCamera(escolha.camera)
      else if (qual === 'cambio') mostrarCambio()
      else {
        const c = carreira()
        const estilo = estilos[escolha.estilo]!
        if (qual === 'estilo') {
          escolha.cor = c.carros[estilo]?.pintura ?? 0
          if (c.carros[estilo]) guardarCarreira({ ...c, atual: estilo })
        }
        // Pintura que já é dele fica valendo na hora; as outras só aparecem no carro
        if (qual === 'cor' && c.carros[estilo]?.pinturas.includes(escolha.cor)) guardarCarreira(pintar(c, estilo, escolha.cor))
        mostrarEscolha()
      }
    })
  }
  el('comprarCarro').addEventListener('click', () => comprar(el('comprarCarro'), comprarCarro(carreira(), estilos[escolha.estilo]!, meuNivel())))
  el('pintar').addEventListener('click', () => comprar(el('pintar'), pintar(carreira(), estilos[escolha.estilo]!, escolha.cor)))
  el('experimentar').addEventListener('click', () => {
    emTeste = true
    escolha.modo = 0
    mostrarModo()
    menu.abrir('pista', 'entrar')
  })
  for (const qual of Object.keys(OFICINA) as Servico[]) {
    const linha = document.createElement('div')
    linha.id = `servico-${qual}`
    linha.className = 'servico'
    linha.innerHTML = `<b>${OFICINA[qual].nome}</b><span><i></i><i></i><i></i></span><button></button><small>${OFICINA[qual].texto}</small>`
    linha.querySelector('button')!.setAttribute('aria-label', `Melhorar: ${OFICINA[qual].nome}`)
    linha.querySelector('button')!.addEventListener('click', (e) => comprar(e.currentTarget as HTMLElement, melhorar(carreira(), estilos[escolha.estilo]!, qual, meuNivel())))
    el('servicos').append(linha)
  }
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
  el('verReplay').addEventListener('click', () => abrirReplay('fim'))
  el('replayNaPausa').addEventListener('click', () => abrirReplay('pausa'))
  el('fotoNaPausa').addEventListener('click', abrirFoto)
  el('tocar').addEventListener('click', tocarOuParar)
  el('voltar5').addEventListener('click', () => irPara(rep.t - 5))
  el('pular5').addEventListener('click', () => irPara(rep.t + 5))
  el('ritmo').addEventListener('click', () => {
    rep.ritmo = (rep.ritmo + 1) % RITMOS.length
    mostrarReplay()
  })
  el('proximoLance').addEventListener('click', proximoLance)
  el('cameraDoReplay').addEventListener('click', () => filmarCom((rep.camera + 1) % CAMERAS_DO_REPLAY.length))
  el('carroDoReplay').addEventListener('click', () => seguirCarro((rep.foco + 1) % rep.lista.length))
  el('fotoNoReplay').addEventListener('click', abrirFoto)
  el('sairDoReplay').addEventListener('click', sairDoReplay)
  el('linhaDoTempo').addEventListener('input', () => irPara(Number(el<HTMLInputElement>('linhaDoTempo').value)))
  el('lente').addEventListener('input', () => (cena.foto.lente = 95 - Number(el<HTMLInputElement>('lente').value)))
  el('inclina').addEventListener('input', () => (cena.foto.inclina = (Number(el<HTMLInputElement>('inclina').value) * Math.PI) / 180))
  el('desfoque').addEventListener('input', () => (cena.foto.desfoque = Number(el<HTMLInputElement>('desfoque').value) / 100))
  el('guardarFoto').addEventListener('click', () => void tirarFoto())
  el('limparTela').addEventListener('click', () => document.body.classList.add('limpa'))
  el('sairDaFoto').addEventListener('click', sairDaFoto)
  el('fecharRevelada').addEventListener('click', () => (el('revelada').hidden = true))
  for (const id of ['pausar', 'continuar']) el(id).addEventListener('click', pausar)
  let conta: { abrirAmigos(): void } | null = null
  let tocarNoMenu: ((qual: ToqueDoMenu) => void) | null = null
  // Antes do menu: ele também lê o perfil, que precisa das corridas antigas
  lerPerfil(corridasAntigas)
  escolha.estilo = -1
  usarOMeu()
  escolherPista()
  mostrarModo()
  usarCamera(0)
  const menu = criarMenu({
    escolha,
    campeonato: CAMPEONATO,
    modos: MODOS,
    feitas: () => emAndamento()?.etapas.length ?? 0,
    montar: mostrarModo,
    largar: comecar,
    toque: (qual) => {
      if (!mudo && contexto?.state === 'running') tocarNoMenu?.(qual)
    },
    enquadrar: (qual) => {
      if (qual === 'inicio') emTeste = false
      if (qual !== 'garagem' && !emTeste) usarOMeu()
      mostrarSaldo()
      if (qual === 'amigos') conta?.abrirAmigos()
      cena.enquadrarMenu(qual)
    },
    tempo,
    noMenu: () => tela === 'menu',
  })
  menu.abrir('inicio')
  if (COM_NUVEM) {
    void import('./conta').then(({ criarConta }) => {
      conta = criarConta({
        tempo,
        aoTrocar: () => {
          // Chegou outro jogo salvo. No meio de uma corrida, o menu se acerta quando ela acabar
          if (tela !== 'menu') return
          escolha.estilo = -1
          usarOMeu()
          mostrarModo()
          menu.abrir(menu.parte())
        },
      })
    })
  }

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
        tocarNoMenu = criarSonsDoMenu(contexto)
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

  // Risco do que passa rápido pela tela: há quem prefira a imagem sempre nítida
  let borrao = true
  try {
    borrao = localStorage.getItem('corrida-realista:borrao') !== '0'
  } catch {
    // Sem armazenamento: começa com borrão
  }
  const mostrarBorrao = () => {
    el('borrao').textContent = borrao ? 'Borrão: sim' : 'Borrão: não'
    cena.borrar(borrao)
  }
  el('borrao').addEventListener('click', () => {
    borrao = !borrao
    mostrarBorrao()
    try {
      localStorage.setItem('corrida-realista:borrao', borrao ? '1' : '0')
    } catch {
      // Vale só enquanto a página estiver aberta
    }
  })
  mostrarBorrao()

  const mostrarImagem = () => {
    el('imagem').textContent = cena.imagemCompleta() ? 'Imagem: completa' : 'Imagem: leve'
  }
  el('imagem').addEventListener('click', () => {
    cena.imagemCompleta(!cena.imagemCompleta())
    mostrarImagem()
  })
  mostrarImagem()
  el('semPlaca').hidden = !cena.lento
  el('placa').textContent = `Vídeo: ${cena.placa.replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 90)}`
  let trocandoAntes = 0
  /** O que dizer ao jogador perto dos boxes ou dentro deles. */
  function falarDosBoxes(p: typeof corrida.jogador) {
    const { pista } = circuito
    if (p.trocando > 0) return `Trocando os pneus: ${p.trocando.toFixed(1).replace('.', ',')} s`
    if (naFaixa(pista, p.s, p.lado)) return p.pronto ? 'Pneus novos! Siga em frente' : 'Limite de 60 nos boxes. Pare na vaga azul'
    const falta = BOXES.de - perto(pista, p.s)
    const precisa = p.carro.desgaste > 0.6 || (corrida.longa && p.paradas === 0 && p.andou > pista.volta * 0.5)
    return precisa && falta > -20 && falta < 260 && p.andou < pista.volta * (corrida.voltas - 0.2) ? 'Boxes à direita, no começo da reta' : ''
  }
  const estiloDe = (i: number) => deles()[i]?.estilo ?? estilos[escolha.estilo]!
  let contou = 0
  let ultimaBatida = 0

  let olhoAntes: { x: number; z: number } | null = null
  /** Na mão, quem não troca bate no limite: o motor corta e volta. */
  const cortando = (c: Carro) => c.manual && c.marcha > 0 && c.rpm > RPM_MAX - 40 && performance.now() % 110 < 55
  /** Giro que se vê e se ouve: parado na largada, acelerar faz o motor roncar. */
  function giroAgora() {
    const c = corrida.jogador.carro
    if (corrida.estado.contagem > 0) return 1100 + 3600 * Math.max(teclas.has('ArrowUp') || teclas.has('KeyW') ? 1 : 0, toques.acelerador)
    return cortando(c) ? RPM_MAX - 350 : c.rpm
  }
  const painel = criarPainel(el('relogios'))

  function tocar(naGrama: boolean, participantes: typeof corrida.participantes, foco: number, dt: number) {
    if (!som) return
    const { estado } = corrida
    const noReplay = tela === 'replay'
    const jogador = participantes[foco]!
    const c = jogador.carro
    som.volume(mudo || tela === 'menu' || tela === 'pausa' || tela === 'foto' || (noReplay && !rep.tocando) ? 0 : tela === 'fim' ? 0.35 : 0.8)
    // Câmera de TV: quem ouve está parado na beira da pista
    const olho = noReplay && CAMERAS_DO_REPLAY[rep.camera]!.qual === TV ? cena.ouvinte() : null
    let deFora: { distancia: number; lado: number; chegando: number } | undefined
    let paraOnde = c.direcao
    if (olho) {
      const [dx, dz] = [c.x - olho.x, c.z - olho.z]
      const d = Math.max(1, Math.hypot(dx, dz))
      paraOnde = Math.atan2(dx, dz)
      const [vx, vz] = [c.u * Math.sin(c.direcao), c.u * Math.cos(c.direcao)]
      deFora = { distancia: d / 3, lado: 0, chegando: -((vx * dx + vz * dz) / d) * RITMOS[rep.ritmo]!.vezes }
      // Trocou de câmera: a pancada de tom seria só do corte
      if (olhoAntes && Math.hypot(olhoAntes.x - olho.x, olhoAntes.z - olho.z) > 1) deFora.chegando = 0
      olhoAntes = { x: olho.x, z: olho.z }
    } else olhoAntes = null
    const outros = new Map<NomeDoEstilo, Outro>()
    for (const [i, p] of participantes.entries()) {
      if (p === jogador || corrida.classificando) continue
      const dx = p.carro.x - (olho ?? c).x
      const dz = p.carro.z - (olho ?? c).z
      const distancia = Math.hypot(dx, dz) / (olho ? 3 : 1)
      const estilo = estiloDe(i)
      if ((outros.get(estilo)?.distancia ?? 90) < distancia) continue
      const o = p.carro
      const meu = olho ? 0 : c.u
      const [vx, vz] = [o.u * Math.sin(o.direcao) - meu * Math.sin(c.direcao), o.u * Math.cos(o.direcao) - meu * Math.cos(c.direcao)]
      outros.set(estilo, {
        estilo,
        distancia,
        lado: (dz * Math.sin(paraOnde) - dx * Math.cos(paraOnde)) / Math.max(Math.hypot(dx, dz), 4),
        rpm: estado.contagem > 0 ? 1100 : o.rpm,
        forca: o.troca > 0 ? 0.1 : p.comandos.acelerador,
        chegando: -(vx * dx + vz * dz) / Math.max(Math.hypot(dx, dz), 1),
      })
    }
    const k = jogador.comandos
    const motor = c.marcha < 0 ? k.freio : k.acelerador
    som.atualizar({
      // Parado na largada, acelerar faz o motor roncar
      rpm: foco === participantes.length - 1 && !noReplay ? giroAgora() : c.rpm,
      forca: c.troca > 0 || cortando(c) ? 0.1 : motor,
      u: c.u,
      derrapando: c.derrapando,
      freando: c.marcha > 0 && k.freio > 0.5,
      naGrama,
      chovendo: circuito.tema.chuva,
      raspando: Math.abs(jogador.lado) > MURETA - 0.1,
      estilo: estiloDe(foco),
      deFora,
      trocando: c.troca > 0,
      vacuo: c.vacuo,
      // Câmera lenta também abafa o som
      dentro: noReplay ? CAMERAS_DO_REPLAY[rep.camera]!.qual === DENTRO || rep.ritmo > 0 : escolha.camera === DENTRO,
      outros: [...outros.values()],
    })
    const atraso = cena.trovao()
    if (atraso !== null) som.trovao(atraso)
    if (tela !== 'corrida' && !(noReplay && rep.tocando && dt > 0 && !olho)) return
    const agora = performance.now()
    if (jogador.impacto > 0.8 && agora - ultimaBatida > 180) {
      som.bater(jogador.impacto)
      ultimaBatida = agora
    }
    if (noReplay) return
    const conta = Math.ceil(estado.contagem)
    if (conta !== contou) som.bipe(conta === 0)
    contou = conta
  }

  // Arrastar com o mouse ou o dedo gira o carro; a rodinha aproxima
  const pista = el('pista')
  pista.addEventListener('pointerdown', (e) => {
    if (document.body.classList.contains('limpa')) document.body.classList.remove('limpa')
    if (tela === 'menu' || tela === 'fim' || tela === 'foto') pista.setPointerCapture(e.pointerId)
  })
  pista.addEventListener('pointermove', (e) => {
    if (!e.isPrimary || !pista.hasPointerCapture(e.pointerId)) return
    if (tela !== 'foto') return cena.girar(e.movementX, e.movementY)
    cena.foto.giro -= e.movementX * 0.006
    cena.foto.altura = limitar(cena.foto.altura + e.movementY * 0.005, -0.15, 1.5)
  })
  pista.addEventListener('wheel', (e) => {
    if (tela === 'menu' || tela === 'fim') cena.aproximar(e.deltaY)
    else if (tela === 'foto') cena.foto.longe = limitar(cena.foto.longe * Math.exp(e.deltaY * 0.001), 1.6, 40)
  }, { passive: true })

  // No replay, os controles somem depois de três segundos sem mexer
  let sossego = 0
  for (const tipo of ['pointermove', 'pointerdown', 'keydown'] as const)
    window.addEventListener(tipo, () => {
      clearTimeout(sossego)
      document.body.classList.remove('quieto')
      sossego = window.setTimeout(() => {
        if (tela === 'replay' && rep.tocando) document.body.classList.add('quieto')
      }, 3000)
    })

  el('camera').addEventListener('click', () => usarCamera((escolha.camera + 1) % CAMERAS.length))

  const usadas = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyR', 'KeyC', 'KeyP', 'KeyM', 'KeyE', 'KeyQ', 'KeyL', 'KeyK', 'Escape']
  // Alguns teclados não informam o código físico da tecla: usa a letra
  const codigo = (e: KeyboardEvent) => e.code || (e.key.length === 1 && e.key !== ' ' ? `Key${e.key.toUpperCase()}` : e.key === ' ' ? 'Space' : e.key)
  window.addEventListener('keydown', (e) => {
    const tecla = codigo(e)
    if (tela === 'foto') {
      if (tecla === 'Escape') {
        if (document.body.classList.contains('limpa')) document.body.classList.remove('limpa')
        else sairDaFoto()
      } else if (tecla === 'KeyH') document.body.classList.toggle('limpa')
      else teclas.add(tecla)
      return
    }
    if (tela === 'replay') {
      const acoes: Record<string, () => void> = {
        Space: tocarOuParar,
        ArrowLeft: () => irPara(rep.t - 5),
        ArrowRight: () => irPara(rep.t + 5),
        KeyV: () => el('ritmo').click(),
        KeyC: () => el('cameraDoReplay').click(),
        KeyN: () => el('carroDoReplay').click(),
        KeyL: proximoLance,
        KeyF: abrirFoto,
        Escape: sairDoReplay,
      }
      if (acoes[tecla]) {
        e.preventDefault()
        if (!e.repeat || tecla.startsWith('Arrow')) acoes[tecla]()
      }
      return
    }
    if (tela !== 'corrida') {
      if (document.getElementById('abertura')) return
      if (menu.tecla(tecla, e.target instanceof HTMLInputElement)) return e.preventDefault()
      if (tecla === 'Enter' && tela !== 'menu' && !(e.target instanceof HTMLButtonElement)) {
        if (tela === 'pausa') pausar()
        else if (tela === 'fim') seguir()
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
    else if (tecla === 'KeyE' || tecla === 'KeyL') {
      if (!e.repeat) trocar(1)
    } else if (tecla === 'KeyQ' || tecla === 'KeyK') {
      if (!e.repeat) trocar(-1)
    }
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
  el('sobeMarcha').addEventListener('pointerdown', () => trocar(1))
  el('desceMarcha').addEventListener('pointerdown', () => trocar(-1))
  // iPhone não tem tela cheia para páginas: esconde o botão
  el('telacheia').hidden = !document.fullscreenEnabled
  // O botão clicado não fica com o foco, senão o Espaço apertaria ele de novo
  document.addEventListener('click', () => tela !== 'menu' && (document.activeElement as HTMLElement | null)?.blur())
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
  const graus = el('pneus').querySelector('b')!
  const quatroPneus = [...el('pneus').querySelectorAll('rect')]
  let noVacuo = false
  /** Quadros do último segundo, para a cena ajustar a nitidez. */
  let medida: number | null = null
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
      const sobra = corrida.jogador.carro.u - velocidadeSegura(circuito.pista, corrida.jogador.s, 0.85 * Math.sqrt(pneuAgora(corrida.jogador.carro)))
      if (sobra > 0) k.acelerador = 0
      if (sobra > 1) k.freio = Math.max(k.freio, limitar(sobra / 4, 0, 1))
    }
    if (tela === 'foto') moverFoto(dt)
    const chegadas = corrida.participantes.filter((p) => p.chegada !== null).length
    if (tela === 'corrida' || tela === 'fim') {
      corrida.avancar(k, dt)
      registrar()
    }
    const { jogador, estado } = corrida
    const { carro } = jogador
    const naGrama = foraDoAsfalto(circuito.pista, jogador.s, jogador.lado)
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
    // No replay, a cena recebe os bonecos no lugar da corrida
    const noReplay = tela === 'replay' || (tela === 'foto' && antesDaFoto === 'replay')
    const vistos = noReplay ? rep.lista : corrida.participantes
    const foco = noReplay ? rep.foco : vistos.length - 1
    let passo = tela === 'pausa' || tela === 'foto' ? 0 : dt
    if (tela === 'replay') {
      passo = rep.tocando ? dt * RITMOS[rep.ritmo]!.vezes : 0
      if (rep.tocando) {
        rep.t = Math.min(gravacao.fim(), rep.t + passo)
        gravacao.ler(rep.t, rep.lista)
        if (rep.t >= gravacao.fim()) {
          rep.tocando = false
          mostrarReplay()
        }
      }
      el<HTMLInputElement>('linhaDoTempo').value = String(rep.t)
      const c = rep.lista[foco]!.carro
      el('momento').textContent = `${tempo(rep.t).slice(0, -3)} de ${tempo(gravacao.fim()).slice(0, -3)} · ${Math.round(Math.abs(c.u) * 3.6)} km/h`
    }
    tocar(noReplay ? foraDoAsfalto(circuito.pista, vistos[foco]!.s, vistos[foco]!.lado) : naGrama, vistos, foco, passo)

    // Antes de desenhar, porque mudar a nitidez apaga a tela
    if (medida !== null) {
      const feito = cena.ajustar(medida)
      if (feito === 'fundo' || feito === 'travando') mostrarImagem()
      medida = null
    }
    cena.desenhar(vistos, passo, tela === 'menu' ? 'menu' : tela === 'fim' ? 'chegada' : tela === 'foto' ? 'foto' : 'corrida', ajuda.linha && !noReplay, corrida.classificando)

    painel(carro, dt, giroAgora())
    const sozinho = corrida.classificando
    el('tempo').textContent = tempo(sozinho ? (jogador.abriu === null ? 0 : estado.tempo - jogador.abriu) : v.tempo)
    el('numero').textContent = !sozinho ? `Volta ${Math.min(v.volta, corrida.voltas)} de ${corrida.voltas}${corrida.longa && !jogador.paradas ? ' · falta parar' : ''}` : jogador.abriu === null ? 'Embale até a linha' : 'Volta valendo'
    el('lugar').hidden = sozinho
    const pneus = 1 - carro.desgaste
    barra.style.width = `${pneus * 100}%`
    barra.style.background = pneus > 0.6 ? '#4ade80' : pneus > 0.3 ? '#fbbf24' : '#f87171'
    const { calor } = carro
    const chuva = carro.chuva > 0
    quatroPneus.forEach((r, i) => r.setAttribute('fill', COR_DO_PNEU[estadoDoPneu(calor[i]!, chuva)]))
    graus.textContent = `${Math.round((calor[0] + calor[1] + calor[2] + calor[3]) / 4)}°`
    const estados = calor.map((t) => estadoDoPneu(t, chuva))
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
    const box = sozinho || tela !== 'corrida' ? '' : falarDosBoxes(jogador)
    el('aviso').textContent = box || (naGrama ? 'Na grama' : carro.boia > 0.35 ? 'Aquaplanando: tire o pé' : carro.trava > 0.6 && carro.chuva > 1 ? 'Roda travando: alivie o freio' : carro.derrapando ? 'Derrapando' : noVacuo ? 'No vácuo' : estados.includes('demais') ? 'Pneu quente demais' : carro.u > 5 && estados.every((e) => e === 'frio') ? 'Pneus frios' : '')
    el('aviso').classList.toggle('vacuo', !!box || (!naGrama && !carro.derrapando && carro.boia <= 0.35 && (carro.trava <= 0.6 || carro.chuva < 2)))
    if (tela === 'corrida' && jogador.trocando > 0)
      for (const quando of [0.86, 0.36]) if (jogador.trocando / TROCA <= quando && trocandoAntes / TROCA > quando) som?.pistola()
    trocandoAntes = jogador.trocando
    roda.style.rotate = `${volante * 100}deg`

    quadros++
    if (agora - desdeFluidez >= 1000) {
      const fluidez = Math.round((quadros * 1000) / (agora - desdeFluidez))
      el('fluidez').textContent = `${fluidez} quadros por segundo`
      if (!document.hidden && tela !== 'foto') medida = fluidez
      quadros = 0
      desdeFluidez = agora
    }
    requestAnimationFrame(quadro)
  }
  requestAnimationFrame(quadro)

  /** Acorde da abertura, assim que o navegador liberar o som. */
  return () => {
    acordarSom()
    void contexto?.resume().then(() => !mudo && tocarNoMenu?.('iniciar')).catch(() => undefined)
  }
}

/** A capa cobre a página enquanto a primeira pista é montada; um clique adianta. */
function tirarCapa(aoIniciar: () => void) {
  const capa = document.getElementById('abertura')
  if (!capa) return
  const tirar = () => {
    capa.classList.add('sai')
    window.setTimeout(() => capa.remove(), 700)
  }
  capa.addEventListener('click', () => {
    tirar()
    // O som só acorda depois deste toque: espera um instante para o acorde não ser cortado
    window.setTimeout(aoIniciar, 60)
  }, { once: true })
  const iniciar = el<HTMLButtonElement>('iniciar')
  iniciar.hidden = false
  iniciar.focus({ preventScroll: true })
}

try {
  tirarCapa(iniciar())
} catch (erro) {
  console.error(erro)
  document.getElementById('abertura')?.remove()
  el('falha').hidden = false
}
