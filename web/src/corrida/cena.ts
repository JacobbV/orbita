// Desenho 3D: luz, sombra, céu, câmeras e o carro sobre o relevo.
import * as THREE from 'three'
import { foraDoAsfalto, TROCA } from './boxes'
import { criarMecanicos } from './mecanicos'
import { criarCabine } from './cabine'
import { criarCarro, type NomeDoEstilo, type Pintura } from './carro3d'
import { criarCenario } from './cenario'
import { criarChuva, criarEspelho } from './chuva'
import { criarCinema } from './cinema'
import { criarEstragoDaPista } from './estragoDaPista'
import type { Participante } from './corrida'
import { anguloMaximo, type Carro } from './fisica'
import { criarNitidez, semPlaca } from './nitidez'
import { criarLinha } from './linha'
import type { Circuito } from './circuitos'
import { criarEstouro, criarFaiscas } from './fogo'
import { MURETA } from './pista'
import { acharPostes, criarLuzDosPostes, entrePostes } from './postes'
import { criarPecas } from './pecas'
import { criarMarcas, criarNuvens } from './rastros'
import { criarReflexo, EM_VOLTA } from './reflexo'
import { criarRelevo } from './relevo'
import { arrasto, criarDiscos, criarSuspensao, criarTremor, pisoEm } from './sentir'
import { criarSol, SO_NA_TELA } from './sombra'
import { criarCeu } from './texturas'
import { criarTempestade } from './tempestade'
import type { Chuva } from './clima'
import { criarPostos, postoDe, type Posto } from './tv'

/** O que a câmera mostra: o carro no menu, a corrida, o carro depois da chegada ou a foto. */
export type Vista = 'menu' | 'corrida' | 'chegada' | 'foto'

export const CAMERAS = ['Atrás', 'Longe', 'Capô', 'De lado', 'De frente', 'Roda', 'Dentro'] as const
const CAPO = 2
export const DENTRO = 6
/** Câmeras da beira da pista, só no replay. */
export const TV = 7
/** Imagens somadas em uma foto com o fundo desfocado. */
const AMOSTRAS = 48
/** Largura da foto guardada, em pixels. */
const LARGURA_DA_FOTO = 2560

/** Para onde o carro vai na tela em cada parte do menu, para não ficar atrás dos quadros. */
const NO_MENU = { inicio: [-0.27, 0], pista: [0, -0.27], garagem: [-0.13, 0], opcoes: [-0.16, 0], perfil: [-0.16, 0], amigos: [-0.2, 0] } as const
const NO_MENU_EM_PE = { inicio: [0, 0.25], pista: [0, -0.2], garagem: [0, 0.2], opcoes: [0, 0.2], perfil: [0, 0.2], amigos: [0, 0.2] } as const

export function criarCena(tela: HTMLCanvasElement, celular: boolean) {
  const desenhista = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' })
  const gl = desenhista.getContext()
  const comNome = gl.getExtension('WEBGL_debug_renderer_info')
  /** Quem está desenhando: o nome da placa de vídeo, como o navegador conta. */
  const placa = String(gl.getParameter(comNome ? comNome.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  const lento = semPlaca(placa)
  // Sem placa de vídeo, o computador recebe a mesma versão leve do celular
  const toque = celular || lento
  const nitidez = criarNitidez(lento ? 0.5 : window.devicePixelRatio)
  desenhista.setPixelRatio(nitidez.valor())
  desenhista.toneMapping = THREE.ACESFilmicToneMapping
  desenhista.toneMappingExposure = 1.05
  desenhista.shadowMap.enabled = true
  desenhista.shadowMap.type = THREE.PCFShadowMap

  const cena = new THREE.Scene()
  const neblina = new THREE.Fog(0, 140, 1250)
  cena.fog = neblina
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1700)
  camera.layers.enable(SO_NA_TELA)
  const luz = new THREE.HemisphereLight()
  const sol = criarSol(toque)
  if (lento) sol.apagar()
  cena.add(luz, ...sol.luzes.flatMap((l) => [l, l.target]))
  // Farol do jogador, só nas pistas à noite
  const farol = new THREE.SpotLight(0xfff0d8, 95, 95, 0.42, 0.7, 0.8)
  cena.add(farol, farol.target)
  const postesAcesos = criarLuzDosPostes(toque)
  cena.add(...postesAcesos.luzes.flatMap((l) => [l, l.target]))
  const tempestade = criarTempestade()

  // Imagem completa: reflexo, clarão e cor de cinema. O celular fica com a leve
  let completa = !toque
  let comBorrao = true
  const espelho = criarEspelho()
  const reflexo = criarReflexo(desenhista)
  const cinema = criarCinema(desenhista, cena, camera)
  const chuva = criarChuva(toque ? 1300 : 9000)
  chuva.clima(0)
  cena.add(chuva.malha)

  const marcas = criarMarcas(toque ? 900 : 4000)
  const nuvens = criarNuvens(toque ? 110 : 420)
  const faiscas = criarFaiscas(toque ? 60 : 260)
  cena.add(marcas.malha, nuvens.malha, faiscas.malha)
  const pecas = criarPecas(cena, toque ? 8 : 26, toque ? 40 : 220)
  /** O que já foi mostrado do estrago de cada carro. */
  let mostrado: { de: Participante['estrago'] | null; lances: number; quedas: number }[] = []
  const cabine = criarCabine(!toque)
  cabine.grupo.visible = false
  const tremor = criarTremor()
  // Quem pediu menos movimento no aparelho fica com a câmera parada
  const semTremor = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let molhada: Chuva = 0
  let luzDoCeu = 1

  let rumo: number | null = null
  let postos: Posto[] = []
  let noPosto = -1
  let aPista!: Circuito['pista']
  let estragoDaPista!: ReturnType<typeof criarEstragoDaPista>
  let mundo = new THREE.Group()
  let relevo!: ReturnType<typeof criarRelevo>
  const equipe = criarMecanicos(cena)
  let linha!: ReturnType<typeof criarLinha>
  let ceu!: ReturnType<typeof criarCeu>

  /** Troca a pista inteira: chão, plantas, céu e luz. */
  function montarPista(circuito: Circuito) {
    const { tema, pista } = circuito
    cena.remove(mundo)
    mundo.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.geometry.dispose()
      for (const m of [o.material].flat() as THREE.MeshLambertMaterial[]) {
        m.map?.dispose()
        m.emissiveMap?.dispose()
        m.normalMap?.dispose()
        ;(m as THREE.Material as THREE.MeshStandardMaterial).roughnessMap?.dispose()
        m.dispose()
      }
      if (o instanceof THREE.InstancedMesh) o.dispose()
    })
    mundo = new THREE.Group()
    // O céu também ilumina e aparece refletido na pintura do carro
    ceu = criarCeu(tema)
    const soCeu = new THREE.Scene()
    soCeu.add(ceu)
    const gerador = new THREE.PMREMGenerator(desenhista)
    cena.environment?.dispose()
    cena.environment = gerador.fromScene(soCeu, 0, 1, 2000).texture
    cena.environmentIntensity = tema.reflexo
    gerador.dispose()

    neblina.color.set(tema.neblina.cor)
    neblina.near = tema.neblina.perto
    neblina.far = tema.neblina.longe
    luz.color.set(tema.luz.ceu)
    luz.groundColor.set(tema.luz.chao)
    luz.intensity = luzDoCeu = tema.luz.forca
    sol.direcao.set(...tema.sol).normalize()
    sol.pintar(tema.corDoSol, tema.forcaDoSol)
    reflexo.recomecar()
    farol.visible = tema.noite

    relevo = criarRelevo(pista, tema.relevo)
    const quebravel = criarCenario(mundo, circuito, relevo, espelho, !toque)
    estragoDaPista = criarEstragoDaPista(mundo, pista, relevo, tema, quebravel, toque)
    postesAcesos.montar(tema.noite ? acharPostes(pista, relevo) : [], entrePostes(pista))
    chuva.clima(tema.chuva)
    espelho.clima(tema.chuva)
    tempestade.recomecar()
    cinema.usar(tema.filme)
    molhada = tema.chuva
    nuvens.clima(tema)
    marcas.limpar()
    nuvens.limpar()
    faiscas.limpar()
    linha = criarLinha(pista, relevo)
    postos = criarPostos(pista)
    aPista = pista
    mundo.add(ceu, linha.malha)
    cena.add(mundo)
    rumo = null
  }
  let modelos: ReturnType<typeof criarCarro>[] = []
  /** Carro que a câmera segue: o do jogador, menos no replay. */
  let foco = 0
  let suspensoes: ReturnType<typeof criarSuspensao>[] = []
  let discos: ReturnType<typeof criarDiscos>[] = []
  let estouros: ReturnType<typeof criarEstouro>[] = []
  /** Monta os carros, na mesma ordem dos participantes. */
  function montarCarros(lista: { estilo: NomeDoEstilo; pintura: Pintura }[]) {
    cena.remove(...modelos.map((m) => m.carro))
    modelos = lista.map((l) => criarCarro(l.estilo, l.pintura))
    suspensoes = lista.map(() => criarSuspensao())
    discos = lista.map(() => criarDiscos())
    estouros = lista.map(() => criarEstouro())
    seguir(modelos.length - 1)
    cinema.borrao.esquecer()
    pecas.limpar()
    mostrado = lista.map(() => ({ de: null, lances: -1, quedas: 0 }))
    cena.add(...modelos.map((m) => m.carro))
  }
  function seguir(qual: number) {
    foco = qual
    for (const m of modelos) m.oco.value = 0
    cabine.encaixar(modelos[qual]!.teto, modelos[qual]!.marca)
    modelos[qual]!.carroceria.add(cabine.grupo)
    rumo = null
    noPosto = -1
  }

  /** Volante do jogador, suavizado, para a cabeça acompanhar a curva. */
  let virando = 0
  /** Câmera em volta do carro, no menu e na chegada: a pessoa pode girar. */
  const volta = { giro: 0.75, altura: 0.16, zoom: 1, mexeu: -Infinity }
  let modo = 0
  let parteDoMenu: keyof typeof NO_MENU = 'inicio'
  const enquadre = { x: 0, y: 0, novo: true }
  const cima = new THREE.Vector3()
  const frente = new THREE.Vector3()
  const lado = new THREE.Vector3()
  const base = new THREE.Matrix4()
  const olhar = new THREE.Vector3()

  function redimensionar() {
    const l = window.innerWidth
    const a = window.innerHeight
    desenhista.setSize(l, a, false)
    cinema.redimensionar(l, a)
    const tela = desenhista.getDrawingBufferSize(new THREE.Vector2())
    espelho.redimensionar(tela.x, tela.y)
    camera.aspect = l / a
    camera.updateProjectionMatrix()
  }
  redimensionar()

  /** Um segundo de jogo com tantos quadros. Primeiro muda a nitidez; no fim dela, a imagem leve e, por último, sem sombras. */
  function ajustar(quadros: number) {
    const feito = nitidez.segundo(quadros)
    if (feito === 'mudou' || feito === 'travando') {
      if (feito === 'travando') {
        completa = false
        sol.apagar()
      }
      desenhista.setPixelRatio(nitidez.valor())
      redimensionar()
    } else if (feito === 'fundo') {
      if (completa) completa = false
      else sol.apagar()
    }
    return feito
  }

  function posicionarCarro(c: Carro, carro: THREE.Group) {
    const h = relevo.alturaDaPista
    const dx = (h(c.x + 1.5, c.z) - h(c.x - 1.5, c.z)) / 3
    const dz = (h(c.x, c.z + 1.5) - h(c.x, c.z - 1.5)) / 3
    cima.set(-dx, 1, -dz).normalize()
    frente.set(Math.sin(c.direcao), 0, Math.cos(c.direcao))
    lado.crossVectors(cima, frente).normalize()
    frente.crossVectors(lado, cima)
    base.makeBasis(lado, cima, frente)
    carro.quaternion.setFromRotationMatrix(base)
    carro.position.set(c.x, h(c.x, c.z) + 0.05, c.z)
  }

  const local = new THREE.Vector3()
  const giroInverso = new THREE.Quaternion()
  /** Marca, fumaça, poeira e respingo que saem das rodas de um carro. */
  function deixarRastro({ carro: c, comandos, lado: onde, s }: Participante, i: number, dt: number) {
    const { carro, rodas } = modelos[i]!
    const perto = camera.position.distanceToSquared(carro.position) < 130 ** 2
    const { frente: naFrente, tras } = arrasto(c, comandos)
    const [sen, cos] = [Math.sin(c.direcao), Math.cos(c.direcao)]
    const [vx, vz] = [c.u * sen + c.v * cos, c.u * cos - c.v * sen]
    const rapido = Math.hypot(vx, vz)
    rodas.forEach((r, j) => {
      const forca = r.frente ? naFrente : tras
      local.copy(r.eixo.position).setY(0).applyQuaternion(carro.quaternion).add(carro.position)
      // Cada roda sente o chão embaixo dela
      const terra = foraDoAsfalto(aPista, s, onde - r.eixo.position.x)
      marcas.riscar(i * 4 + j, local.x, local.z, relevo.alturaDaPista, molhada || terra ? 0 : forca)
      if (!perto) return
      const solta = (tipo: 'fumaca' | 'poeira' | 'agua', porSegundo: number, alto: number, leva: number) => {
        if (Math.random() < porSegundo * dt) nuvens.soltar(tipo, local.x, local.y + 0.05, local.z, vx * leva, vz * leva, Math.min(1, alto))
      }
      if (terra) solta('poeira', r.frente || rapido < 4 ? 0 : rapido * 1.2, 0.3 + rapido / 32, 0.4)
      else if (molhada) solta('agua', rapido < 9 || (r.frente && c.agua < 0.7) ? 0 : [0, 13, 30, 52][molhada]! * (0.6 + 0.8 * c.agua), (rapido / 55 + forca * 0.4) * (0.65 + 0.2 * molhada), 0.55)
      else if (forca > 0.35) solta('fumaca', 42 * forca, forca, 0.22)
    })
  }

  /** Amassa o carro e solta as peças e os cacos das batidas novas. */
  function mostrarEstrago({ estrago: e, carro: c }: Participante, i: number) {
    const m = mostrado[i]!
    if (m.de === e && m.lances === e.diario.length) return
    const { carro, estragar, desprender, cores } = modelos[i]!
    // Corrida nova ou volta no tempo: nada voa, as peças já aparecem no chão
    const novo = m.de !== e
    if (novo) m.quedas = 0
    estragar(e)
    const chao = relevo.alturaDaPista
    for (const q of e.quedas.slice(m.quedas)) {
      const solta = desprender(q.peca)
      if (!solta) continue
      const jaCaida = novo || Math.hypot(q.x - c.x, q.z - c.z) > 12
      if (jaCaida) solta.objeto.position.set(q.x, 0, q.z)
      const [sen, cos] = [Math.sin(q.direcao), Math.cos(q.direcao)]
      const fora = jaCaida ? 0 : 2.2
      local.copy(solta.objeto.position).sub(carro.position).setY(0).normalize().multiplyScalar(fora)
      local.x += (q.u * sen + q.v * cos) * 0.7
      local.y += jaCaida ? 0 : 1.6 + Math.random() * 1.5
      local.z += (q.u * cos - q.v * sen) * 0.7
      pecas.soltar(solta, local, jaCaida, chao)
    }
    const ultimo = e.diario[e.diario.length - 1]
    if (!novo && e.diario.length > m.lances && ultimo && ultimo.golpe.forca > 3.5) {
      const { golpe: g, lugar: l } = ultimo
      const [sen, cos] = [Math.sin(c.direcao), Math.cos(c.direcao)]
      local.set(g.x, 0.55, g.z).applyQuaternion(carro.quaternion).add(carro.position)
      pecas.lascar(Math.min(26, Math.round(g.forca * 1.8)), local, l.u * sen + l.v * cos, l.u * cos - l.v * sen, cores)
    }
    Object.assign(m, { de: e, lances: e.diario.length, quedas: e.quedas.length })
  }

  /** Metal raspando na mureta ou em outro carro. */
  function soltarFaiscas(p: Participante, todos: Participante[], carro: THREE.Group, dt: number) {
    const c = p.carro
    if (camera.position.distanceToSquared(carro.position) > 90 ** 2) return
    const [sen, cos] = [Math.sin(c.direcao), Math.cos(c.direcao)]
    const [vx, vz] = [c.u * sen + c.v * cos, c.u * cos - c.v * sen]
    const naMureta = Math.abs(p.lado) > MURETA - 0.1
    if (naMureta && Math.abs(c.u) > 7) {
      const n = Math.floor(Math.abs(c.u) * 5 * dt + Math.random())
      for (let i = 0; i < n; i++) {
        local.set(-Math.sign(p.lado) * 1, 0.35 + Math.random() * 0.3, (Math.random() - 0.5) * 3.8).applyQuaternion(carro.quaternion).add(carro.position)
        faiscas.soltar(1, local.x, local.y, local.z, vx, vz, carro.position.y)
      }
    }
    if (p.impacto < 2 || naMureta) return
    // Entre dois carros, saem do meio do caminho entre eles
    const outro = todos.find((o) => o !== p && Math.hypot(o.carro.x - c.x, o.carro.z - c.z) < 5.5)
    if (outro) faiscas.soltar(Math.min(16, Math.round(p.impacto * 2)), (outro.carro.x + c.x) / 2, carro.position.y + 0.5, (outro.carro.z + c.z) / 2, vx, vz, carro.position.y)
  }

  /** Câmera de TV: parada na beira da pista, vira para o carro e dá zoom. */
  let relogioDaTv = 0
  function filmar(p: Participante, carro: THREE.Group, dt: number) {
    const qual = postoDe(postos, p.s, aPista.volta)
    const trocou = qual !== noPosto
    noPosto = qual
    const posto = postos[qual]!
    const onde = aPista.ponto(posto.s, posto.lado)
    camera.position.set(onde.x, relevo.altura(onde.x, onde.z) + posto.alto, onde.z)
    olhar.copy(carro.position).addScaledVector(cima, 0.6)
    const d = camera.position.distanceTo(olhar)
    // Quem opera a câmera segura o carro mais ou menos do mesmo tamanho, com um limite de zoom
    const certo = THREE.MathUtils.clamp(2 * Math.atan((camera.aspect < 1 ? 6 : 3.6) / d) * THREE.MathUtils.RAD2DEG, 7, 62)
    camera.near = 0.3
    camera.fov = trocou ? certo : camera.fov + (certo - camera.fov) * Math.min(1, dt * 5)
    camera.updateProjectionMatrix()
    camera.up.set(0, 1, 0)
    camera.lookAt(olhar)
    // Mão de quem filma
    relogioDaTv += dt
    const treme = semTremor ? 0 : camera.fov * 0.00005
    camera.rotateY(treme * (Math.sin(relogioDaTv * 2.3) + 0.6 * Math.sin(relogioDaTv * 5.1)))
    camera.rotateX(treme * (Math.sin(relogioDaTv * 1.9 + 1) + 0.6 * Math.sin(relogioDaTv * 6.3)))
  }

  /** Modo foto: em volta do carro, com lente, inclinação e fundo desfocado. */
  const foto = { giro: 0, altura: 0.2, longe: 7, x: 0, y: 0, z: 0, lente: 40, inclina: 0, desfoque: 0 }
  const tripe = new THREE.Vector3()
  let amostra = 0
  let retratoAntes = ''
  function enquadrar(carro: THREE.Group) {
    olhar.copy(carro.position).add(local.set(foto.x, 0.6 + foto.y, foto.z))
    const d = foto.longe * Math.cos(foto.altura)
    tripe.set(olhar.x + Math.sin(foto.giro) * d, olhar.y + foto.longe * Math.sin(foto.altura), olhar.z + Math.cos(foto.giro) * d)
    tripe.y = Math.max(tripe.y, relevo.altura(tripe.x, tripe.z) + 0.18)
    camera.near = 0.1
    camera.fov = foto.lente
    camera.updateProjectionMatrix()
    camera.up.set(0, 1, 0)
    camera.position.copy(tripe)
    camera.lookAt(olhar)
    // Cada imagem é vista de um ponto diferente da lente: só o que está na distância do carro fica nítido
    if (foto.desfoque > 0) {
      const r = foto.desfoque * 0.08 * Math.sqrt((amostra * 0.7548776662) % 1)
      const a = amostra * 2.39996323
      camera.translateX(Math.cos(a) * r)
      camera.translateY(Math.sin(a) * r)
      camera.lookAt(olhar)
    }
    camera.rotateZ(foto.inclina)
  }

  const olho = new THREE.Vector3()
  function posicionarCamera(p: Participante, carro: THREE.Group, dt: number, vista: Vista) {
    const c = p.carro
    const alvo = c.direcao + (Math.abs(c.u) > 4 ? Math.atan2(c.v, Math.abs(c.u)) * 0.5 : 0)
    if (rumo === null) rumo = alvo
    const diferenca = Math.atan2(Math.sin(alvo - rumo), Math.cos(alvo - rumo))
    rumo += diferenca * Math.min(1, dt * 6)

    const s = suspensoes[foco]!
    const vitrine = vista === 'menu' || vista === 'chegada'
    const dentro = vista === 'corrida' && modo === DENTRO
    cabine.grupo.visible = dentro
    modelos[foco]!.oco.value = dentro ? 1 : 0
    if (vista === 'foto' || (!vitrine && modo === TV)) {
      carro.visible = true
      if (camera.view?.enabled) camera.clearViewOffset()
      if (vista === 'foto') enquadrar(carro)
      else filmar(p, carro, dt)
      rumo = null
      return
    }
    const abertura = 60 + Math.min(18, Math.abs(c.u) * 0.26) * (dentro ? 0.45 : 1)
    // Dentro do carro, o painel fica a um palmo da câmera
    const perto = dentro ? 0.12 : 0.3
    if (Math.abs(camera.fov - abertura) > 0.1 || camera.near !== perto) {
      camera.near = perto
      camera.fov = abertura
      camera.updateProjectionMatrix()
    }
    carro.visible = vitrine || modo !== CAPO
    // O painel ocupa um lado da tela: o carro aparece no outro
    const l = window.innerWidth
    const alt = window.innerHeight
    if (!vitrine) {
      if (camera.view?.enabled) camera.clearViewOffset()
    } else {
      const emPe = camera.aspect < 1
      const [px, py] = vista === 'chegada' ? (emPe ? [0, 0.34] : [0.21, 0]) : (emPe ? NO_MENU_EM_PE : NO_MENU)[parteDoMenu]
      const anda = enquadre.novo ? 1 : Math.min(1, dt * 6)
      enquadre.x += (px - enquadre.x) * anda
      enquadre.y += (py - enquadre.y) * anda
      enquadre.novo = false
      camera.setViewOffset(l, alt, l * enquadre.x, alt * enquadre.y, l, alt)
    }
    if (vitrine) {
      // A câmera passeia devagar em volta do carro
      if (performance.now() - volta.mexeu > 5000) volta.giro += dt * 0.12
      const a = c.direcao + volta.giro
      const longe = (camera.aspect < 1 ? 11 : 8) * volta.zoom
      const d = longe * Math.cos(volta.altura)
      const x = c.x + Math.sin(a) * d
      const z = c.z + Math.cos(a) * d
      camera.up.set(0, 1, 0)
      camera.position.set(x, Math.max(carro.position.y + 0.55 + longe * Math.sin(volta.altura), relevo.altura(x, z) + 0.35), z)
      camera.fov = 48
      camera.updateProjectionMatrix()
      camera.lookAt(c.x, carro.position.y + 0.55, c.z)
      rumo = null
      return
    }
    if (modo === CAPO) {
      camera.position.copy(carro.position).addScaledVector(cima, 1.15 + s.altura).addScaledVector(frente, 0.5)
      camera.up.copy(cima)
      camera.lookAt(olhar.copy(camera.position).addScaledVector(frente, 10).addScaledVector(cima, -0.35 - s.bico * 6))
      return
    }
    if (dentro) {
      // O olho vai com a carroceria e procura a saída da curva
      const { carroceria } = modelos[foco]!
      const eu = cabine.grupo.position
      carroceria.updateWorldMatrix(true, false)
      camera.position.copy(olho.copy(eu).setX(eu.x + s.lado * 0.5)).applyMatrix4(carroceria.matrixWorld)
      camera.up.copy(cima)
      camera.lookAt(olhar.copy(olho).add(local.set(-virando * 0.14, -0.13, 1)).applyMatrix4(carroceria.matrixWorld))
      return
    }
    if (modo > CAPO) {
      // Câmeras presas ao carro: de lado, de frente e colada na roda
      const longe = camera.aspect < 1 ? 1.6 : 1
      const [aoLado, acima, adiante] = [[-5.4 * longe, 1.15, 0.2], [-1.1, 1.35, 6.2 * longe], [-1.75, 0.62, -0.75]][modo - CAPO - 1]!
      const [miraLado, miraAcima, miraAdiante] = [[0, 0.6, 0.2], [0, 0.65, 0], [-0.98, 0.42, 1.6]][modo - CAPO - 1]!
      camera.up.copy(cima)
      camera.position.copy(carro.position).addScaledVector(lado, aoLado!).addScaledVector(cima, acima!).addScaledVector(frente, adiante!)
      camera.position.y = Math.max(camera.position.y, relevo.altura(camera.position.x, camera.position.z) + 0.3)
      camera.lookAt(olhar.copy(carro.position).addScaledVector(lado, miraLado!).addScaledVector(cima, miraAcima!).addScaledVector(frente, miraAdiante!))
      return
    }
    const emPe = camera.aspect < 1
    const distancia = (emPe ? 10 : 6.8) + (modo === 1 ? 5 : 0) + THREE.MathUtils.clamp(s.empuxo * 0.055, -0.6, 0.45)
    const alto = (emPe ? 3.6 : 2.5) + (modo === 1 ? 2 : 0)
    const sen = Math.sin(rumo)
    const cos = Math.cos(rumo)
    const x = c.x - sen * distancia
    const z = c.z - cos * distancia
    const chao = Math.max(relevo.altura(x, z), carro.position.y - distancia * 0.12)
    camera.up.set(0, 1, 0)
    camera.position.set(x, (chao + carro.position.y) / 2 + alto, z)
    camera.position.y = Math.max(camera.position.y, relevo.altura(x, z) + 1)
    const h = relevo.alturaDaPista(c.x + sen * 5, c.z + cos * 5)
    camera.lookAt(c.x + sen * 5, (h + carro.position.y) / 2 + 1.05, c.z + cos * 5)
  }

  let ultimos: [Participante[], boolean] = [[], false]
  /** Desenha os carros na ordem das cores; a câmera segue o do jogador, o último, ou o escolhido no replay. */
  function desenhar(participantes: Participante[], dt: number, vista: Vista, comLinha: boolean, sozinho = false) {
    ultimos = [participantes, sozinho]
    // O modo foto não tem pressa: no computador, usa sempre a imagem completa
    const bonita = completa || (vista === 'foto' && !toque)
    if (vista === 'foto') {
      const retrato = Object.values(foto).join()
      if (retrato !== retratoAntes || foto.desfoque === 0) amostra = 0
      retratoAntes = retrato
      // Foto pronta: deixa na tela e descansa
      if (amostra >= AMOSTRAS) return
    } else retratoAntes = ''
    participantes.forEach((p, i) => {
      const { carro: c, comandos } = p
      const { carro, carroceria, rodas, raio, calor, fogo, lanterna, luzDeRe, farois, detalhar } = modelos[i]!
      posicionarCarro(c, carro)
      // No menu e na classificação, só aparece o carro do jogador
      carro.visible = i === foco || (vista !== 'menu' && !sozinho)
      // Câmera colada no carro: quem encosta não pode aparecer por dentro
      if (i !== foco && modo > CAPO && vista === 'corrida') {
        local.copy(camera.position).sub(carro.position).applyQuaternion(giroInverso.copy(carro.quaternion).invert())
        if (Math.abs(local.x) < 1.25 && Math.abs(local.z) < 2.8 && local.y < 1.6) carro.visible = false
      }
      // Zoom conta como estar perto
      detalhar(camera.position.distanceTo(carro.position) * Math.min(1, camera.fov / 60) < (vista === 'foto' ? 40 : toque ? 12 : 22))
      // A carroceria mergulha na freada, inclina na curva e balança no chão ruim
      const s = suspensoes[i]!
      // Cada roda sente o chão embaixo dela
      const pisos = rodas.map((r) => {
        const onde = p.lado - r.eixo.position.x
        return pisoEm(onde, foraDoAsfalto(aPista, p.s, onde))
      })
      s.avancar(c, pisos, p.impacto, dt)
      carroceria.rotation.set(s.bico, 0, s.lado)
      carroceria.position.y = s.altura
      if (dt > 0 && vista !== 'menu' && carro.visible) {
        deixarRastro(p, i, dt)
        soltarFaiscas(p, participantes, carro, dt)
      }
      mostrarEstrago(p, i)
      const d = discos[i]!
      d.avancar(c, comandos, dt)
      calor[0]!.value = d.frente
      calor[1]!.value = d.tras
      if (dt > 0) estouros[i]!.avancar(c.rpm, c.troca > 0, comandos.acelerador > 0.3, dt)
      fogo.acender(vista === 'menu' ? 0 : estouros[i]!.forca)
      // Troca de pneus: o carro sobe no macaco, a roda velha sai e a nova entra
      const feito = p.trocando > 0 ? 1 - p.trocando / TROCA : 1
      const degrau = (a: number, b: number) => THREE.MathUtils.smoothstep(feito, a, b)
      const macaco = degrau(0, 0.1) - degrau(0.88, 0.97)
      carro.position.y += macaco * 0.1
      carroceria.position.y += macaco * 0.03
      const fora = degrau(0.18, 0.36) - degrau(0.5, 0.72)
      for (const [j, r] of rodas.entries()) {
        r.eixo.position.y = raio + s.rodas[j]!
        r.roda.position.x = Math.sign(r.eixo.position.x) * fora * 0.75
        r.roda.visible = !(feito > 0.38 && feito < 0.48)
        r.roda.rotation.x += (c.u * dt) / raio
        if (r.frente) r.eixo.rotation.y = -comandos.volante * anguloMaximo(c.u)
      }
      // Freio: vermelho forte. Ré: branco.
      const freando = c.marcha > 0 ? comandos.freio > 0 : comandos.acelerador > 0
      lanterna.set(freando ? 0xff4a36 : 0x4a0a0a)
      farois.grupo.visible = farol.visible
      farois.noChao.visible = i !== foco
      luzDeRe.set(c.marcha < 0 ? 0xffffff : 0x3a3f4a)
    })
    equipe(vista === 'menu' ? [] : participantes, aPista, relevo)
    estragoDaPista.avancar(participantes, (i) => i === foco || (vista !== 'menu' && !sozinho), (i) => modelos[i]!.rodas.map((r) => r.eixo.position), camera.position, vista === 'menu' ? 0 : dt)
    const eu = participantes[foco]!
    const c = eu.carro
    const { carro } = modelos[foco]!
    const { volante } = eu.comandos
    // `cima` e `frente` passam a ser os do carro seguido
    posicionarCarro(c, carro)
    virando += (volante - virando) * Math.min(1, dt * 5)
    posicionarCamera(eu, carro, dt, vista)
    if (vista === 'corrida' && modo !== TV && !semTremor) {
      if (dt > 0) tremor.avancar(c.u, pisoEm(eu.lado, foraDoAsfalto(aPista, eu.s, eu.lado)), eu.impacto, dt)
      camera.rotateX(tremor.y)
      camera.rotateY(tremor.x)
      camera.rotateZ(tremor.gira)
    }
    if (cabine.grupo.visible) cabine.atualizar(c, volante)
    nuvens.atualizar(dt)
    faiscas.atualizar(dt)
    if (vista !== 'menu') pecas.atualizar(dt, relevo.alturaDaPista, sozinho ? [participantes[foco]!.carro] : participantes.map((p) => p.carro))
    if (farol.visible)
      participantes.forEach(({ carro: k, comandos }, i) => modelos[i]!.farois.atualizar(camera, k.marcha > 0 ? comandos.freio > 0 : comandos.acelerador > 0))
    linha.malha.visible = comLinha && vista === 'corrida'
    if (linha.malha.visible) linha.atualizar(eu.s, c.u)
    ceu.position.set(camera.position.x, 0, camera.position.z)
    sol.seguir(carro.position, c.direcao)
    postesAcesos.seguir(eu.s)
    if (molhada === 3) {
      const raio = tempestade.avancar(dt, c.direcao, semTremor)
      ;(ceu.material.uniforms['raio']!.value as THREE.Vector4).copy(raio.desenho)
      luz.intensity = luzDoCeu * (1 + 1.5 * raio.desenho.w)
      sol.direcao.copy(raio.direcao)
      sol.clarao(1.7 * raio.desenho.w)
    }
    if (farol.visible) {
      farol.position.copy(carro.position).addScaledVector(cima, 0.75).addScaledVector(frente, 1.9)
      farol.target.position.copy(carro.position).addScaledVector(frente, 30).addScaledVector(cima, -0.6)
    }
    if (bonita) {
      const [cai, dentro] = [chuva.malha.visible, cabine.grupo.visible]
      chuva.malha.visible = cabine.grupo.visible = false
      reflexo.desenhar(cena, carro)
      chuva.malha.visible = cai
      cabine.grupo.visible = dentro
    } else reflexo.desligar()
    EM_VOLTA.gotas.value = molhada > 0 && bonita ? 1 + ((EM_VOLTA.gotas.value + dt) % 600) : 0
    if (chuva.malha.visible) {
      const [sen, cos] = [Math.sin(c.direcao), Math.cos(c.direcao)]
      const anda = vista === 'corrida' && modo !== TV ? 1 : 0
      chuva.atualizar(camera.position, (c.u * sen + c.v * cos) * anda, (c.u * cos - c.v * sen) * anda, dt)
      espelho.uniformes.relogio.value += dt
      espelho.uniformes.ligado.value = bonita ? 1 : 0
      if (bonita) {
        chuva.malha.visible = false
        const dentro = cabine.grupo.visible
        cabine.grupo.visible = false
        espelho.desenhar(desenhista, cena, camera)
        cabine.grupo.visible = dentro
        chuva.malha.visible = true
      }
    }
    if (cabine.grupo.visible) cabine.refletir(desenhista, cena, carro, completa)
    if (bonita) {
      const passando = participantes.flatMap(({ carro: k }, i) => {
        const { carro: grupo, raio, rodas } = modelos[i]!
        const f = rodas[0]!.eixo.position
        const t = rodas[rodas.length - 1]!.eixo.position
        return grupo.visible ? [{ carro: grupo, u: k.u, raio, rodas: [Math.min(Math.abs(f.x), Math.abs(t.x)), Math.max(f.z, t.z), Math.min(f.z, t.z)] as [number, number, number] }] : []
      })
      const andou = cinema.borrao.preparar(passando, dt)
      cinema.desenhar(vista === 'foto' && foto.desfoque > 0 ? amostra++ : null, andou && comBorrao && !semTremor && (vista === 'corrida' || vista === 'chegada'))
    }
    else desenhista.render(cena, camera)
    marcas.enviado()
    estragoDaPista.enviado()
  }

  /** Tira a foto em tamanho grande, com todas as amostras de uma vez. */
  function fotografar() {
    desenhista.setPixelRatio(Math.max(1, Math.min(4, LARGURA_DA_FOTO / Math.max(window.innerWidth, window.innerHeight))))
    redimensionar()
    retratoAntes = ''
    do desenhar(ultimos[0], 0, 'foto', false, ultimos[1])
    while (!toque && foto.desfoque > 0 && amostra < AMOSTRAS)
    const pronta = new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/jpeg', 0.94))
    desenhista.setPixelRatio(nitidez.valor())
    redimensionar()
    retratoAntes = ''
    return pronta
  }

  return {
    enquadrarMenu(parte: keyof typeof NO_MENU) {
      parteDoMenu = parte
    },
    borrar(sim: boolean) {
      comBorrao = sim
    },
    desenhar,
    seguir,
    foto,
    fotografar,
    /** Começa a foto de onde a câmera já está, se ela estiver do lado de fora do carro. */
    prepararFoto() {
      const alvo = local.copy(modelos[foco]!.carro.position)
      alvo.y += 0.6
      const d = olhar.copy(camera.position).sub(alvo)
      const longe = d.length()
      const fora = longe > 3
      Object.assign(foto, {
        giro: fora ? Math.atan2(d.x, d.z) : ultimos[0][foco]!.carro.direcao + 0.6,
        altura: fora ? THREE.MathUtils.clamp(Math.asin(d.y / longe), -0.1, 1.4) : 0.15,
        longe: fora ? THREE.MathUtils.clamp(longe, 3, 8) : 7,
        x: 0, y: 0, z: 0, lente: 40, inclina: 0, desfoque: 0,
      })
    },
    /** Onde está a câmera, para o som do replay. */
    ouvinte: () => camera.position,
    /** Segundos até o trovão do último raio chegar, uma vez só; nulo sem raio novo. */
    trovao: () => tempestade.trovao(),
    montarPista,
    montarCarros,
    placa,
    lento,
    redimensionar,
    ajustar,
    /** Gira a câmera do menu e da chegada: valores em pixels arrastados. */
    girar(dx: number, dy: number) {
      volta.giro -= dx * 0.009
      volta.altura = THREE.MathUtils.clamp(volta.altura + dy * 0.006, 0, 1.25)
      volta.mexeu = performance.now()
    },
    aproximar(passo: number) {
      volta.zoom = THREE.MathUtils.clamp(volta.zoom * Math.exp(passo * 0.001), 0.62, 1.5)
      volta.mexeu = performance.now()
    },
    /** Troca entre a imagem completa e a leve; sem valor, só informa qual está em uso. */
    imagemCompleta(nova = completa) {
      completa = nova
      return completa
    },
    recomecar: () => {
      rumo = null
      noPosto = -1
      estragoDaPista.recomecar()
      marcas.limpar()
      nuvens.limpar()
      faiscas.limpar()
      pecas.limpar()
      for (const m of mostrado) m.de = null
    },
    /** Escolhe a câmera pela posição em `CAMERAS`. */
    usarCamera(qual: number) {
      modo = qual
      rumo = null
      noPosto = -1
    },
  }
}
