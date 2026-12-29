// Câmera de dentro: painel, volante com as mãos do piloto, conta-giros e retrovisor.
// Tudo é medido a partir do olho do motorista, que senta à esquerda (+x), olhando para +z.
import { luzesDaTroca } from './painel'
import * as THREE from 'three'
import type { Carro } from './fisica'
import type { Marca } from './identidade'
import { COR_DO_PNEU, estadoDoPneu } from './pneu'
import { verLeve } from './sombra'
import { textura } from './texturas'

/** Do meio do carro até o banco, e do teto até o olho. */
const BANCO = 0.36
const ATE_O_TETO = 0.21
const RPM_MAX = 7500
const GIRO_DO_VOLANTE = 1.35

/** Retrovisor: largura e altura em metros. */
const ESPELHO = [0.25, 0.07] as const

const feitos = new Map<Marca, THREE.Texture>()
/** Nome da marca no meio do volante. */
function noVolante(marca: Marca) {
  let t = feitos.get(marca)
  if (!t) {
    t = textura(192, 44, (k) => {
      k.fillStyle = '#9aa3b8'
      k.font = 'italic bold 34px sans-serif'
      k.textAlign = 'center'
      k.textBaseline = 'middle'
      k.fillText(marca.toUpperCase(), 96, 23, 184)
    })
    feitos.set(marca, t)
  }
  return t
}

export function criarCabine(completa: boolean) {
  const grupo = new THREE.Group()
  const escuro = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.82 })
  const forro = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.95 })
  const metal = new THREE.MeshStandardMaterial({ color: 0x8d939c, roughness: 0.42, metalness: 0.9 })
  const luva = new THREE.MeshStandardMaterial({ color: 0x24272e, roughness: 0.75 })
  const manga = new THREE.MeshStandardMaterial({ color: 0x1b2f66, roughness: 0.9 })
  const ciano = new THREE.MeshStandardMaterial({ color: 0x0f8fa8, roughness: 0.5 })

  function por(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, dono: THREE.Object3D = grupo) {
    const malha = new THREE.Mesh(g, m)
    malha.position.set(x, y, z)
    // O teto do carro faz sombra aqui dentro
    malha.receiveShadow = true
    dono.add(malha)
    return malha
  }
  /** Barra reta entre dois pontos. */
  function barra(a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, largura: number, fundo: number, m: THREE.Material) {
    const [de, ate] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const malha = por(new THREE.BoxGeometry(largura, fundo, de.distanceTo(ate)), m, 0, 0, 0)
    malha.position.copy(de).add(ate).multiplyScalar(0.5)
    malha.lookAt(ate)
  }

  // Painel: um perfil de lado, esticado de uma porta à outra
  const perfil = new THREE.Shape()
  perfil.moveTo(-1.42, -0.32)
  perfil.quadraticCurveTo(-0.8, -0.215, -0.66, -0.225)
  perfil.quadraticCurveTo(-0.59, -0.235, -0.59, -0.29)
  perfil.lineTo(-0.64, -0.36)
  perfil.lineTo(-0.6, -0.62)
  perfil.lineTo(-1.42, -0.62)
  const larguraDoPainel = 1.58
  const meio = -BANCO
  por(new THREE.ExtrudeGeometry(perfil, { depth: larguraDoPainel, bevelEnabled: false, curveSegments: 10 }).rotateY(Math.PI / 2), escuro, meio - larguraDoPainel / 2, 0, 0)
  por(new THREE.BoxGeometry(larguraDoPainel, 0.007, 0.01), ciano, meio, -0.325, 0.607)
  // Saídas de ar e tela do meio
  for (const x of [meio + 0.1, meio - 0.1, meio - 0.62]) {
    por(new THREE.BoxGeometry(0.15, 0.05, 0.02), forro, x, -0.275, 0.588)
    for (const y of [-0.262, -0.275, -0.288]) por(new THREE.BoxGeometry(0.14, 0.003, 0.024), metal, x, y, 0.587)
  }
  // Portas, colunas e a beirada do teto
  for (const lado of [1, -1]) {
    const x = meio + lado * 0.8
    por(new THREE.BoxGeometry(0.07, 0.42, 1.7), escuro, x, -0.45, 0.1)
    por(new THREE.BoxGeometry(0.075, 0.008, 1.6), ciano, x, -0.3, 0.1)
    barra([x, -0.24, 0.98], [meio + lado * 0.62, 0.2, 0.36], 0.05, 0.07, forro)
  }
  barra([meio + 0.66, 0.205, 0.36], [meio - 0.66, 0.205, 0.36], 0.05, 0.06, forro)

  // Mostrador: conta-giros, marcha e velocidade, desenhados a cada mudança
  const tela = document.createElement('canvas')
  tela.width = 512
  tela.height = 208
  const g = tela.getContext('2d')!
  const mostrador = new THREE.CanvasTexture(tela)
  mostrador.colorSpace = THREE.SRGBColorSpace
  const visor = por(new THREE.PlaneGeometry(0.262, 0.1065), new THREE.MeshBasicMaterial({ map: mostrador }), 0, -0.216, 0.575)
  visor.rotation.set(-0.3, Math.PI, 0, 'YXZ')
  const capa = por(new THREE.CylinderGeometry(0.185, 0.2, 0.14, 24, 1, true, -1.15, 2.3).rotateX(Math.PI / 2), forro, 0, -0.33, 0.62)
  forro.side = THREE.DoubleSide
  capa.rotation.x = 0.1
  let escrito = ''
  function escrever(c: Carro) {
    const giro = Math.min(1, c.rpm / RPM_MAX)
    const km = Math.round(Math.abs(c.u) * 3.6)
    const marcha = c.marcha < 0 ? 'R' : String(c.marcha)
    const agora = `${Math.round(giro * 90)} ${km} ${marcha} ${Math.round(c.desgaste * 40)} ${c.calor.map((t) => Math.round(t / 2)).join()}`
    if (agora === escrito) return
    escrito = agora
    g.fillStyle = '#05070d'
    g.fillRect(0, 0, 512, 208)
    // Luzes de troca: verdes na hora certa de passar a marcha
    const luzes = luzesDaTroca(c, 12)
    for (let i = 0; i < 12; i++) {
      g.fillStyle = i < luzes.quantas ? luzes.cor : '#1a2030'
      g.beginPath()
      g.arc(146 + i * 20, 14, 7, 0, 7)
      g.fill()
    }
    // Conta-giros redondo, à esquerda
    const [x, y, r] = [104, 122, 76]
    const angulo = (k: number) => 2.5 + k * 4.42
    g.lineWidth = 9
    g.strokeStyle = '#1f2a44'
    g.beginPath()
    g.arc(x, y, r, angulo(0), angulo(1))
    g.stroke()
    g.strokeStyle = '#f43f5e'
    g.beginPath()
    g.arc(x, y, r, angulo(0.88), angulo(1))
    g.stroke()
    g.strokeStyle = '#22d3ee'
    g.beginPath()
    g.arc(x, y, r, angulo(0), angulo(Math.max(0.01, giro)))
    g.stroke()
    g.fillStyle = '#b9c3dc'
    g.font = 'bold 17px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (let i = 0; i <= 7; i++) {
      const a = angulo((i * 1000) / RPM_MAX)
      g.fillText(String(i), x + Math.cos(a) * 55, y + Math.sin(a) * 55)
    }
    g.strokeStyle = '#ff6b4a'
    g.lineWidth = 5
    g.lineCap = 'round'
    g.beginPath()
    const a = angulo(giro)
    g.moveTo(x - Math.cos(a) * 12, y - Math.sin(a) * 12)
    g.lineTo(x + Math.cos(a) * 66, y + Math.sin(a) * 66)
    g.stroke()
    g.lineCap = 'butt'
    g.fillStyle = '#e8edf8'
    g.font = 'bold 104px sans-serif'
    g.fillText(marcha, 246, 122)
    g.font = 'bold 66px sans-serif'
    g.fillText(String(km), 402, 106)
    g.fillStyle = '#8b96b5'
    g.font = '20px sans-serif'
    g.fillText('km/h', 402, 150)
    g.fillStyle = '#1f2a44'
    g.fillRect(332, 178, 140, 10)
    g.fillStyle = c.desgaste < 0.4 ? '#34d399' : c.desgaste < 0.7 ? '#fbbf24' : '#f43f5e'
    g.fillRect(332, 178, 140 * (1 - c.desgaste), 10)
    // Os quatro pneus, cada um com a cor da sua temperatura
    c.calor.forEach((t, i) => {
      g.fillStyle = COR_DO_PNEU[estadoDoPneu(t, c.chuva > 0)]
      g.fillRect(480 + (i % 2) * 14, 156 + (i > 1 ? 20 : 0), 10, 16)
    })
    mostrador.needsUpdate = true
  }

  // Volante e mãos
  const coluna = new THREE.Group()
  coluna.position.set(0, -0.285, 0.415)
  coluna.rotation.x = 0.38
  grupo.add(coluna)
  const volante = new THREE.Group()
  coluna.add(volante)
  const aro = 0.168
  por(new THREE.TorusGeometry(aro, 0.0155, 14, 56), luva, 0, 0, 0, volante)
  por(new THREE.TorusGeometry(aro, 0.0162, 14, 6, 0.12).rotateZ(Math.PI / 2 - 0.06), ciano, 0, 0, 0, volante)
  for (const a of [0.12, Math.PI - 0.12, -Math.PI / 2]) {
    const raio = por(new THREE.BoxGeometry(aro - 0.03, 0.03, 0.01), metal, Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0.012, volante)
    raio.rotation.z = a
  }
  por(new THREE.CylinderGeometry(0.052, 0.058, 0.03, 28).rotateX(Math.PI / 2), escuro, 0, 0, 0.004, volante)
  const nome = por(
    new THREE.PlaneGeometry(0.088, 0.02),
    new THREE.MeshBasicMaterial({
      transparent: true,
      map: noVolante('Orbe'),
    }),
    0, 0, -0.013, volante,
  )
  nome.rotation.y = Math.PI
  const bracos = [1, -1].map((lado) => {
    const mao = new THREE.Group()
    mao.position.set(lado * aro, 0.012, 0)
    volante.add(mao)
    // Costas da mão, quatro dedos dobrados no aro e o polegar por dentro
    por(new THREE.SphereGeometry(1, 18, 14).scale(0.03, 0.046, 0.026), luva, lado * 0.014, 0, -0.018, mao)
    for (let i = 0; i < 4; i++) {
      const dedo = por(new THREE.CapsuleGeometry(0.0098, 0.03, 5, 10), luva, lado * 0.01, 0.034 - i * 0.021, 0.018, mao)
      dedo.rotation.set(0, 0, Math.PI / 2 + lado * 0.1)
    }
    const polegar = por(new THREE.CapsuleGeometry(0.0105, 0.034, 5, 10), luva, -lado * 0.012, 0.036, -0.016, mao)
    polegar.rotation.z = lado * 0.55
    por(new THREE.BoxGeometry(0.03, 0.007, 0.004), ciano, lado * 0.016, -0.008, -0.044, mao)
    const antebraco = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1, 16).translate(0, -0.5, 0), manga)
    grupo.add(antebraco)
    return { mao, antebraco, cotovelo: new THREE.Vector3(lado * 0.3, -0.62, 0.02) }
  })

  // Retrovisor: no computador mostra a pista de verdade
  const alvo = new THREE.WebGLRenderTarget(completa ? 448 : 4, completa ? 128 : 4, { type: THREE.HalfFloatType, samples: completa ? 2 : 0 })
  const atras = new THREE.PerspectiveCamera(17, ESPELHO[0] / ESPELHO[1], 0.5, 900)
  verLeve(atras)
  const [ex, ey, ez] = [meio + 0.11, 0.135, 0.6]
  const noTeto = new THREE.Group()
  noTeto.position.set(ex, ey, ez)
  grupo.add(noTeto)
  por(new THREE.BoxGeometry(ESPELHO[0] + 0.018, ESPELHO[1] + 0.018, 0.018), forro, 0, 0, 0.012, noTeto)
  por(new THREE.BoxGeometry(0.014, 0.09, 0.014), forro, 0, 0.07, 0.02, noTeto)
  const vidro = new THREE.PlaneGeometry(...ESPELHO).rotateY(Math.PI)
  // Espelho troca a esquerda pela direita
  const uv = vidro.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
  const refletido = new THREE.MeshBasicMaterial({ map: alvo.texture })
  const apagado = new THREE.MeshStandardMaterial({ color: 0x9fb0c8, roughness: 0.12, metalness: 1 })
  const espelho = por(vidro, refletido, 0, 0, 0, noTeto)
  // Virado para o olho do motorista
  noTeto.rotation.y = Math.atan2(ex, ez) * 0.75

  const pulso = new THREE.Vector3()
  const paraBaixo = new THREE.Vector3(0, -1, 0)
  const rumo = new THREE.Vector3()
  let quadro = 0
  return {
    grupo,
    /** Encaixa a cabine em um carro: o olho fica um pouco abaixo do teto dele. */
    encaixar(teto: number, marca: Marca) {
      ;(nome.material as THREE.MeshBasicMaterial).map = noVolante(marca)
      grupo.position.set(BANCO, teto - ATE_O_TETO, -0.16)
    },
    atualizar(c: Carro, girado: number) {
      escrever(c)
      volante.rotation.z = girado * GIRO_DO_VOLANTE
      coluna.updateMatrix()
      volante.updateMatrix()
      for (const { mao, antebraco, cotovelo } of bracos) {
        pulso.set(mao.position.x * 1.1, mao.position.y - 0.04, -0.03).applyMatrix4(volante.matrix).applyMatrix4(coluna.matrix)
        antebraco.position.copy(pulso)
        antebraco.quaternion.setFromUnitVectors(paraBaixo, rumo.copy(cotovelo).sub(pulso).normalize())
        antebraco.scale.y = cotovelo.distanceTo(pulso)
      }
    },
    /** Desenha o que está atrás do carro, um quadro sim e outro não. */
    refletir(desenhista: THREE.WebGLRenderer, cena: THREE.Scene, carro: THREE.Object3D, ligado: boolean) {
      espelho.material = ligado ? refletido : apagado
      if (!ligado || quadro++ % 2) return
      carro.updateWorldMatrix(true, false)
      atras.position.set(0, 1.25, -1.6).applyMatrix4(carro.matrixWorld)
      atras.up.set(0, 1, 0)
      atras.lookAt(rumo.set(0, 0.75, -30).applyMatrix4(carro.matrixWorld))
      const sombra = desenhista.shadowMap.autoUpdate
      desenhista.shadowMap.autoUpdate = false
      carro.visible = false
      desenhista.setRenderTarget(alvo)
      desenhista.render(cena, atras)
      desenhista.setRenderTarget(null)
      carro.visible = true
      desenhista.shadowMap.autoUpdate = sombra
    },
  }
}
