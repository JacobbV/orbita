// A pista que se estraga: mureta que amassa, pneus da barreira que se espalham, terra que suja o asfalto.
// É só desenho: a direção, a aderência e o limite da pista não mudam. Tudo fica até o fim da corrida.
import * as THREE from 'three'
import { foraDoAsfalto } from './boxes'
import type { Tema } from './circuitos'
import type { Participante } from './corrida'
import { MURETA, type Pista } from './pista'
import { criarMarcas } from './rastros'
import type { Relevo } from './relevo'
import { SO_NA_TELA } from './sombra'

/** Pneu da barreira: raio e metade da largura. */
export const RAIO = 0.33
export const MEIA_LARGURA = 0.17
const GRAVIDADE = 9.81
/** Metade da largura e do comprimento do carro. */
const [CARRO_X, CARRO_Z] = [1, 2.25]

export interface PneuSolto {
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  /** Ângulo do tombo: 0 ou meia volta é deitado, um quarto de volta é em pé. */
  tombo: number
  giroDoTombo: number
  /** Para onde rola e quanto já rolou. */
  rumo: number
  rolou: number
  cor: number
  dormindo: boolean
}

/** Quanto o pneu ocupa de altura, do centro ao chão, conforme o tombo. */
export const apoio = (tombo: number) => RAIO * Math.abs(Math.sin(tombo)) + MEIA_LARGURA * Math.abs(Math.cos(tombo))

/** Avança um pneu solto: voa, quica, rola em pé enquanto tem embalo e acaba deitado. No chão fofo, para antes. */
export function moverPneu(p: PneuSolto, chao: number, dt: number, fofo = false) {
  if (p.dormindo) return
  p.vy -= GRAVIDADE * dt
  p.x += p.vx * dt
  p.y += p.vy * dt
  p.z += p.vz * dt
  p.tombo += p.giroDoTombo * dt
  const rapido = Math.hypot(p.vx, p.vz)
  const altura = chao + apoio(p.tombo)
  if (p.y > altura + 0.01) {
    p.rolou += (rapido / RAIO) * dt
    return
  }
  p.y = altura
  if (p.vy < 0) p.vy = p.vy < -1.2 ? -p.vy * 0.45 : 0
  const emPe = Math.abs(Math.sin(p.tombo)) > 0.8
  const rola = emPe && rapido > 1.6
  const para = Math.exp(-(rola ? 0.5 : 3.2) * (fofo ? 2.4 : 1) * dt)
  p.vx *= para
  p.vz *= para
  p.rolou += rola ? (rapido / RAIO) * dt : 0
  if (rola) {
    p.rumo = Math.atan2(p.vx, p.vz)
    p.giroDoTombo *= Math.exp(-8 * dt)
    return
  }
  // Sem embalo, cai para o lado em que já pende
  const deitado = Math.round(p.tombo / Math.PI) * Math.PI
  p.giroDoTombo += (deitado - p.tombo) * 60 * dt
  p.giroDoTombo *= Math.exp(-7 * dt)
  if (rapido < 0.12 && Math.abs(deitado - p.tombo) < 0.03 && Math.abs(p.giroDoTombo) < 0.15 && p.vy === 0) {
    p.tombo = deitado
    p.y = chao + MEIA_LARGURA
    p.vx = p.vz = p.giroDoTombo = 0
    p.dormindo = true
  }
}

/** Fundo do amassado, em metros, a `d` metros do ponto da batida. */
export function amassado(forca: number, d: number) {
  if (forca < 2) return 0
  const largo = 0.8 + forca * 0.07
  return Math.min(0.8, 0.085 * forca) * Math.exp(-((d / largo) ** 2))
}

/** Sujeira nos pneus depois de andar `metros`: junta depressa na terra e sai aos poucos no asfalto. */
export function sujar(sujeira: number, naTerra: boolean, metros: number) {
  return naTerra ? 1 - (1 - sujeira) * Math.exp(-metros / 7) : sujeira * Math.exp(-metros / 34)
}

/** Canto do carro que encosta na mureta: quanto fica à frente do meio do carro, ao longo da pista. */
export function pontoDaBatida(desvio: number, lado: number) {
  const [sen, cos] = [Math.sin(desvio), Math.cos(desvio)]
  let [fora, onde] = [-Infinity, 0]
  for (const z of [CARRO_Z, -CARRO_Z])
    for (const x of [CARRO_X, -CARRO_X]) {
      const para = -Math.sign(lado) * (z * sen + x * cos)
      if (para > fora + 1e-6) [fora, onde] = [para, z * cos - x * sen]
    }
  return onde
}

/** O que o cenário entrega para poder ser estragado. */
export interface Quebravel {
  barras: { malha: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; lado: number; onda: [number, number][] }[]
  postes: { malha: THREE.InstancedMesh; lugares: { s: number; lado: number }[] }
  /** `longe` é a forma simples; `detalhe` mostra as pilhas perto da câmera e `sombra` serve à sombra e aos reflexos. */
  pilhas: { longe: THREE.InstancedMesh; sombra: THREE.InstancedMesh | null; detalhe: THREE.InstancedMesh | null; cores: number[]; lugares: { s: number; lado: number; matriz: THREE.Matrix4 }[] }
}

/** Colunas por trecho de mureta: a original tem uma a cada 4 m. */
const FINO = 8

interface Torrao { x: number; y: number; z: number; vx: number; vy: number; vz: number; tamanho: number; giro: number; mato: boolean; parado: boolean }

/** Tudo o que já se estragou em uma corrida. */
interface Estado {
  fundo: Float32Array[]
  raspado: Float32Array[]
  pilhas: Set<number>
  tocadas: Set<number>
  pneus: PneuSolto[]
  torroes: Torrao[]
  sujeira: Map<number, number>
  trilha: ReturnType<ReturnType<typeof criarMarcas>['guardar']> | null
}

export function criarEstragoDaPista(cena: THREE.Object3D, pista: Pista, relevo: Relevo, tema: Tema, { barras, postes, pilhas }: Quebravel, toque: boolean) {
  const LIMITE = toque ? { pneus: 30, torroes: 90, trilha: 900, trechos: 16 } : { pneus: 130, torroes: 520, trilha: 6000, trechos: 70 }
  const trechos = Math.round(pista.volta / 4)
  const porColuna = pista.volta / (trechos * FINO)

  // Mureta: cada trecho batido troca a chapa lisa por uma com mais dobras
  const linhas = barras[0]!.onda.length
  const colunas = FINO + 1
  const forma = new THREE.BufferGeometry()
  const posicao = new THREE.BufferAttribute(new Float32Array(LIMITE.trechos * colunas * linhas * 3), 3)
  const cor = new THREE.BufferAttribute(new Float32Array(LIMITE.trechos * colunas * linhas * 3), 3)
  const ordem: number[] = []
  for (let t = 0; t < LIMITE.trechos; t++)
    for (let c = 0; c < FINO; c++)
      for (let i = 0; i < linhas - 1; i++) {
        const a = (t * colunas + c) * linhas + i
        ordem.push(a, a + linhas, a + 1, a + 1, a + linhas, a + linhas + 1)
      }
  forma.setAttribute('position', posicao)
  forma.setAttribute('color', cor)
  forma.setIndex(ordem)
  forma.setDrawRange(0, 0)
  const doMetal = barras[0]!.malha.material.clone()
  doMetal.vertexColors = true
  const amassada = new THREE.Mesh(forma, doMetal)
  amassada.frustumCulled = false
  amassada.visible = false
  cena.add(amassada)
  /** Onde começa cada trecho no índice da chapa lisa; não existe na frente das garagens. */
  const inicios = barras.map(({ malha }) => {
    const m = new Map<number, number>()
    const { array } = malha.geometry.index!
    const passo = (linhas - 1) * 6
    for (let k = 0; k < array.length; k += passo) m.set(Math.floor(array[k]! / linhas), k)
    return m
  })
  const lisas = barras.map(({ malha }) => malha.geometry.index!.array.slice())
  /** Trechos já trocados, na ordem: [barra, trecho]. */
  let trocados: [number, number][] = []

  const pneu = new THREE.InstancedMesh(
    // Perfil do pneu, com o buraco do meio; o eixo é o y
    new THREE.LatheGeometry([[0.17, -0.1], [0.19, -MEIA_LARGURA], [0.29, -MEIA_LARGURA], [RAIO, -0.11], [RAIO, 0.11], [0.29, MEIA_LARGURA], [0.19, MEIA_LARGURA], [0.17, 0.1], [0.17, -0.1]].map(([r, y]) => new THREE.Vector2(r, y)), toque ? 9 : 16),
    new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
    LIMITE.pneus,
  )
  pneu.castShadow = true
  pneu.frustumCulled = false
  pneu.count = 0
  const torrao = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), LIMITE.torroes)
  torrao.frustumCulled = false
  torrao.count = 0
  torrao.layers.set(SO_NA_TELA)
  // Cor da sujeira: areia no litoral, terra no sertão, terra escura com mato nas outras
  const praia = tema.plantas.quais === 'coqueiros'
  const seca = tema.plantas.quais === 'caatinga'
  const terra = new THREE.Color(praia ? 0xd2bd92 : seca ? 0x94623f : 0x5f452c)
  const mato = new THREE.Color(0x4f6426)
  const trilha = criarMarcas(LIMITE.trilha, { cor: terra.clone().multiplyScalar(tema.noite ? 0.2 : 0.62), forca: tema.chuva ? 0.5 : 0.85, meia: 0.15, passo: 0.8 })
  trilha.malha.layers.set(SO_NA_TELA)
  cena.add(pneu, torrao, trilha.malha)

  const novo = (): Estado => ({
    fundo: barras.map(() => new Float32Array(trechos * FINO)),
    raspado: barras.map(() => new Float32Array(trechos * FINO)),
    pilhas: new Set(), tocadas: new Set(), pneus: [], torroes: [], sujeira: new Map(), trilha: null,
  })
  let estado = novo()
  /** O replay usa outra lista de participantes: cada lista tem o seu estrago, e o da corrida volta depois. */
  const estados = new WeakMap<Participante[], Estado>()
  let lista: Participante[] | null = null
  let apagar = false
  let caidas = 0

  const molde = new THREE.Object3D()
  const tom = new THREE.Color()
  const eixo = new THREE.Vector3()
  const parte = new THREE.Quaternion()
  const nada = new THREE.Matrix4().makeScale(0, 0, 0)

  function posicionarPoste(i: number) {
    const { s, lado } = postes.lugares[i]!
    const qual = lado < 0 ? 0 : 1
    const f = estado.fundo[qual]![Math.round(s / porColuna) % (trechos * FINO)]!
    const p = pista.ponto(s, lado + Math.sign(lado) * f * 0.8)
    molde.position.set(p.x, relevo.alturaDaPista(p.x, p.z) + 0.38 - f * 0.08, p.z)
    molde.rotation.set(0, f ? p.direcao : 0, f ? -Math.sign(lado) * -f * 0.7 : 0, 'YXZ')
    molde.scale.setScalar(1)
    molde.updateMatrix()
    postes.malha.setMatrixAt(i, molde.matrix)
  }

  /** Refaz as chapas dobradas a partir do que está guardado. */
  function dobrar() {
    trocados.forEach(([b, j], t) => {
      const { lado, onda } = barras[b]!
      const [fundo, raspado] = [estado.fundo[b]!, estado.raspado[b]!]
      for (let c = 0; c < colunas; c++) {
        const k = (j * FINO + c) % (trechos * FINO)
        const s = (j * FINO + c) * porColuna
        const f = fundo[k]!
        onda.forEach(([m, alto], i) => {
          // A chapa dobra, enruga e cede um pouco
          const ruga = Math.sin(s * 5.1 + i * 1.9) * 0.16 + Math.sin(s * 11.7 + i) * 0.08
          const p = pista.ponto(s, m + lado * f * (0.9 + ruga))
          const v = (t * colunas + c) * linhas + i
          posicao.setXYZ(v, p.x, relevo.alturaDaPista(p.x, p.z) + alto - f * (0.1 + 0.12 * ruga), p.z)
          const sujo = Math.min(1, raspado[k]!) * (0.55 + 0.45 * Math.abs(Math.sin(s * 3.3 + i * 2.6)))
          cor.setXYZ(v, 1 - sujo * 0.82, 1 - sujo * 0.84, 1 - sujo * 0.85)
        })
      }
    })
    posicao.needsUpdate = cor.needsUpdate = true
    forma.setDrawRange(0, trocados.length * FINO * (linhas - 1) * 6)
    forma.computeVertexNormals()
    amassada.visible = trocados.length > 0
  }
  function trocar(b: number, j: number) {
    if (trocados.length >= LIMITE.trechos || trocados.some(([x, y]) => x === b && y === j)) return
    const onde = inicios[b]!.get(j)
    if (onde === undefined) return
    const indice = barras[b]!.malha.geometry.index!
    ;(indice.array as Uint32Array).fill(0, onde, onde + (linhas - 1) * 6)
    indice.needsUpdate = true
    trocados.push([b, j])
  }
  const mexidos = new Set<number>()
  function arrumarPostes(b: number, de: number, ate: number) {
    postes.lugares.forEach(({ s, lado }, i) => {
      if ((lado < 0 ? 0 : 1) !== b) return
      const d = Math.abs(s - (de + ate) / 2)
      if (Math.min(d, pista.volta - d) > (ate - de) / 2) return
      mexidos.add(i)
      posicionarPoste(i)
    })
    postes.malha.instanceMatrix.needsUpdate = true
  }

  function bater(s: number, lado: number, forca: number, adiante: number) {
    const b = lado < 0 ? 0 : 1
    const total = trechos * FINO
    const meio = s / porColuna
    const alcance = Math.ceil((2.2 * (0.8 + forca * 0.07) + 5) / porColuna)
    for (let i = -alcance; i <= alcance; i++) {
      const k = Math.floor(meio) + i
      const d = (k - meio) * porColuna
      const q = ((k % total) + total) % total
      const f = amassado(forca, d)
      estado.fundo[b]![q] = Math.min(0.95, Math.max(estado.fundo[b]![q]!, f) + Math.min(estado.fundo[b]![q]!, f) * 0.35)
      // O carro raspa para a frente depois de bater
      const frente = d * adiante
      const risco = frente < 0 ? Math.exp(-((d / 0.9) ** 2)) : Math.exp(-((d / 3) ** 2))
      estado.raspado[b]![q] = Math.min(1, estado.raspado[b]![q]! + risco * Math.min(1, forca / 7))
      if (f > 0.008 || risco > 0.1) for (const j of [Math.floor(q / FINO), Math.floor((q - 1 + total) % total / FINO)]) trocar(b, j)
    }
    dobrar()
    arrumarPostes(b, s - alcance * porColuna, s + alcance * porColuna)
  }

  const r = () => Math.random() - 0.5
  function desmontar(i: number, vx: number, vz: number, forca: number) {
    estado.pilhas.add(i)
    const { matriz, lado, s } = pilhas.lugares[i]!
    const p = pista.ponto(s)
    // Para dentro da pista
    const [dx, dz] = [Math.cos(p.direcao) * Math.sign(lado), -Math.sin(p.direcao) * Math.sign(lado)]
    for (let n = 0; n < 3; n++) {
      if (estado.pneus.length >= LIMITE.pneus) {
        const velho = estado.pneus.findIndex((q) => q.dormindo)
        if (velho < 0) return
        estado.pneus.splice(velho, 1)
      }
      const leva = 0.05 + Math.random() ** 2 * 0.5
      const solta = 0.8 + Math.random() * (1 + forca * 0.35)
      estado.pneus.push({
        x: matriz.elements[12]! + r() * 0.1, y: matriz.elements[13]! + 0.18 + n * 0.35, z: matriz.elements[14]! + r() * 0.1,
        vx: vx * leva + dx * solta + r() * 2, vy: 1 + Math.random() * Math.min(5, 1 + forca * 0.35 + Math.hypot(vx, vz) * 0.05), vz: vz * leva + dz * solta + r() * 2,
        tombo: 0, giroDoTombo: r() * 14, rumo: Math.random() * 6.28, rolou: 0, cor: pilhas.cores[i]!, dormindo: false,
      })
    }
  }

  function largar(x: number, y: number, z: number, vx: number, vz: number) {
    if (estado.torroes.length >= LIMITE.torroes) estado.torroes.shift()
    estado.torroes.push({
      x: x + r() * 0.3, y: y + 0.12, z: z + r() * 0.3, vx: vx * (0.25 + Math.random() * 0.5) + r() * 3, vy: 0.6 + Math.random() * 2, vz: vz * (0.25 + Math.random() * 0.5) + r() * 3,
      tamanho: praia ? 0.02 + Math.random() * 0.025 : 0.025 + Math.random() ** 2 * 0.075, giro: Math.random() * 6.28, mato: !praia && !seca && Math.random() < 0.45, parado: false,
    })
  }

  /** Põe na tela tudo o que o estado diz: usado ao recomeçar e ao entrar ou sair do replay. */
  function refazer() {
    barras.forEach(({ malha }, b) => {
      malha.geometry.index!.array.set(lisas[b]!)
      malha.geometry.index!.needsUpdate = true
    })
    trocados = []
    estado.fundo.forEach((f, b) => f.forEach((v, k) => {
      if (v > 0.008 || estado.raspado[b]![k]! > 0.1) {
        trocar(b, Math.floor(k / FINO))
        if (k % FINO === 0) trocar(b, (Math.floor(k / FINO) - 1 + trechos) % trechos)
      }
    }))
    dobrar()
    for (const i of mexidos) posicionarPoste(i)
    postes.malha.instanceMatrix.needsUpdate = true
    ondeOlhou.setScalar(Infinity)
    if (estado.trilha) trilha.devolver(estado.trilha)
    else trilha.limpar()
    pintarPneus()
    pintarTorroes()
  }
  /** De onde a câmera estava quando as pilhas foram separadas em perto e longe. */
  const ondeOlhou = new THREE.Vector3(Infinity, 0, 0)
  function pintarPilhas(olho: THREE.Vector3) {
    ondeOlhou.copy(olho)
    const { longe, sombra, detalhe, lugares, cores } = pilhas
    let n = 0
    lugares.forEach(({ matriz }, i) => {
      const caiu = estado.pilhas.has(i)
      sombra?.setMatrixAt(i, caiu ? nada : matriz)
      const perto = detalhe && !caiu && (matriz.elements[12]! - olho.x) ** 2 + (matriz.elements[14]! - olho.z) ** 2 < 55 ** 2
      longe.setMatrixAt(i, caiu || perto ? nada : matriz)
      if (!perto) return
      detalhe.setMatrixAt(n, matriz)
      detalhe.setColorAt(n++, tom.setHex(cores[i]!))
    })
    for (const m of [longe, sombra, detalhe]) if (m) m.instanceMatrix.needsUpdate = true
    if (!detalhe) return
    detalhe.count = n
    detalhe.visible = n > 0
    if (detalhe.instanceColor) detalhe.instanceColor.needsUpdate = true
  }
  function pintarPneus() {
    pneu.count = estado.pneus.length
    pneu.visible = pneu.count > 0
    estado.pneus.forEach((p, i) => {
      molde.position.set(p.x, p.y, p.z)
      molde.scale.setScalar(1)
      // Rumo, depois o tombo para o lado e, por dentro, a rolagem em volta do eixo do pneu
      molde.quaternion.setFromAxisAngle(eixo.set(0, 1, 0), p.rumo)
      molde.quaternion.multiply(parte.setFromAxisAngle(eixo.set(0, 0, 1), p.tombo))
      molde.quaternion.multiply(parte.setFromAxisAngle(eixo.set(0, 1, 0), -p.rolou))
      molde.updateMatrix()
      pneu.setMatrixAt(i, molde.matrix)
      pneu.setColorAt(i, tom.setHex(p.cor))
    })
    pneu.instanceMatrix.needsUpdate = true
    if (pneu.instanceColor) pneu.instanceColor.needsUpdate = true
  }
  function pintarTorroes() {
    torrao.count = estado.torroes.length
    torrao.visible = torrao.count > 0
    estado.torroes.forEach((t, i) => {
      molde.position.set(t.x, t.y, t.z)
      molde.rotation.set(t.giro, t.giro * 2, 0)
      molde.scale.set(t.tamanho * 1.3, t.tamanho * 0.8, t.tamanho)
      molde.updateMatrix()
      torrao.setMatrixAt(i, molde.matrix)
      torrao.setColorAt(i, tom.copy(t.mato ? mato : terra).multiplyScalar(0.7 + 0.4 * ((t.giro * 7) % 1)))
    })
    torrao.instanceMatrix.needsUpdate = true
    if (torrao.instanceColor) torrao.instanceColor.needsUpdate = true
  }

  /** Mureta é limite para os pneus também. */
  function segurar(p: PneuSolto, s: number, lado: number) {
    if (Math.abs(lado) < MURETA + 0.72) return
    const q = pista.ponto(s, Math.sign(lado) * (MURETA + 0.7))
    ;[p.x, p.z] = [q.x, q.z]
    // Para fora da pista
    const n = [-Math.cos(q.direcao) * Math.sign(lado), Math.sin(q.direcao) * Math.sign(lado)] as const
    const fora = p.vx * n[0] + p.vz * n[1]
    if (fora > 0) {
      p.vx -= n[0] * fora * 1.4
      p.vz -= n[1] * fora * 1.4
    }
  }
  /** O carro encosta no pneu: empurra para fora e passa a velocidade. */
  function empurrar(p: PneuSolto, { x, z, u, v, direcao }: Participante['carro']) {
    const [ax, az] = [p.x - x, p.z - z]
    if (ax * ax + az * az > 9) return
    const [sen, cos] = [Math.sin(direcao), Math.cos(direcao)]
    const [lx, lz] = [ax * cos - az * sen, ax * sen + az * cos]
    const [sx, sz] = [CARRO_X + RAIO - Math.abs(lx), CARRO_Z + RAIO - Math.abs(lz)]
    if (sx <= 0 || sz <= 0 || p.y > relevo.alturaDaPista(p.x, p.z) + 1.2) return
    const [vx, vz] = [u * sen + v * cos, u * cos - v * sen]
    const rapido = Math.hypot(vx, vz)
    if (rapido < 0.3 && p.dormindo) return
    // Sai pelo lado mais perto
    const [px, pz] = sx < sz ? [Math.sign(lx) * sx, 0] : [0, Math.sign(lz) * sz]
    p.x += px * cos + pz * sen
    p.z += -px * sen + pz * cos
    // Quem é pego de frente escapa para um dos lados, em vez de ir junto com o carro
    const lateral = Math.sign(lx || 1) * rapido * (0.18 + Math.random() * 0.25)
    const leva = 0.25 + Math.random() * 0.4
    p.vx = vx * leva + lateral * cos
    p.vz = vz * leva - lateral * sen
    if (rapido > 4) {
      p.vy = Math.min(5, rapido * (0.05 + Math.random() * 0.1))
      p.giroDoTombo += r() * Math.min(12, rapido * 0.5)
    }
    p.dormindo = false
  }

  return {
    /** Corrida nova ou outro momento do replay: vale para a próxima lista desenhada. */
    recomecar() {
      apagar = true
    },
    /** `aparece`: se o carro está na tela; `rodas`: lugar de cada roda dentro do carro. */
    avancar(participantes: Participante[], aparece: (i: number) => boolean, rodas: (i: number) => { x: number; z: number }[], olho: THREE.Vector3, passo: number) {
      if (participantes !== lista) {
        if (lista) {
          estado.trilha = trilha.guardar()
          estados.set(lista, estado)
        }
        estado = estados.get(participantes) ?? novo()
        lista = participantes
        refazer()
      } else if (apagar) {
        estado = novo()
        refazer()
      }
      apagar = false
      if (pilhas.lugares.length && (!(ondeOlhou.distanceToSquared(olho) < 100) || estado.pilhas.size !== caidas)) {
        caidas = estado.pilhas.size
        pintarPilhas(olho)
      }
      if (passo <= 0) return
      const dt = Math.min(passo, 0.05)
      participantes.forEach((p, i) => {
        if (!aparece(i)) return
        const c = p.carro
        const [sen, cos] = [Math.sin(c.direcao), Math.cos(c.direcao)]
        const [vx, vz] = [c.u * sen + c.v * cos, c.u * cos - c.v * sen]
        const rapido = Math.hypot(vx, vz)
        const naMureta = Math.abs(p.lado) > MURETA - 0.1
        const bateu = naMureta && p.impacto > 2
        if (bateu) {
          const desvio = c.direcao - pista.ponto(p.s).direcao
          bater((p.s + pontoDaBatida(desvio, p.lado) + pista.volta) % pista.volta, p.lado, p.impacto, Math.sign(c.u * Math.cos(desvio) - c.v * Math.sin(desvio)) || 1)
        }
        if (Math.abs(p.lado) > MURETA - 2.4 && rapido > 3)
          pilhas.lugares.forEach((q, n) => {
            if (estado.pilhas.has(n) || q.lado * p.lado < 0) return
            const [ax, az] = [q.matriz.elements[12]! - c.x, q.matriz.elements[14]! - c.z]
            if (ax * ax + az * az > 9) return
            const [lx, lz] = [Math.abs(ax * cos - az * sen), Math.abs(ax * sen + az * cos)]
            if (lx > CARRO_X + RAIO - 0.08 || lz > CARRO_Z + RAIO) return
            // Na pancada voa tudo o que ele alcança; raspando, só algumas pilhas
            if (bateu || (!estado.tocadas.has(n) && Math.random() < 0.3)) desmontar(n, vx, vz, bateu ? p.impacto : 1)
            estado.tocadas.add(n)
          })
        for (const q of estado.pneus) empurrar(q, c)

        const perto = (olho.x - c.x) ** 2 + (olho.z - c.z) ** 2 < 170 ** 2
        rodas(i).forEach((roda, j) => {
          const naTerra = foraDoAsfalto(pista, p.s, p.lado - roda.x)
          const qual = i * 4 + j
          const suja = sujar(estado.sujeira.get(qual) ?? 0, naTerra, rapido * dt)
          estado.sujeira.set(qual, suja)
          const [x, z] = [c.x + roda.x * cos + roda.z * sen, c.z - roda.x * sen + roda.z * cos]
          trilha.riscar(qual, x, z, relevo.alturaDaPista, naTerra || suja < 0.05 ? 0 : suja)
          if (!naTerra && perto && rapido > 3 && suja > 0.2 && Math.random() < suja * suja * rapido * 1.1 * dt * (toque ? 0.4 : 1)) largar(x, relevo.alturaDaPista(x, z), z, vx, vz)
        })
      })
      if (estado.pneus.some((p) => !p.dormindo)) {
        for (const p of estado.pneus) {
          if (p.dormindo) continue
          const { s, lado } = pista.localizar(p)
          moverPneu(p, relevo.alturaDaPista(p.x, p.z) + 0.05, dt, foraDoAsfalto(pista, s, lado))
          segurar(p, s, lado)
        }
        pintarPneus()
      }
      if (estado.torroes.some((t) => !t.parado)) {
        for (const t of estado.torroes) {
          if (t.parado) continue
          t.vy -= GRAVIDADE * dt
          t.x += t.vx * dt
          t.y += t.vy * dt
          t.z += t.vz * dt
          t.giro += 9 * dt
          const chao = relevo.alturaDaPista(t.x, t.z) + 0.06 + t.tamanho * 0.4
          if (t.y > chao) continue
          t.y = chao
          t.vy = 0
          t.vx *= Math.exp(-6 * dt)
          t.vz *= Math.exp(-6 * dt)
          t.parado = Math.hypot(t.vx, t.vz) < 0.3
        }
        pintarTorroes()
      }
    },
    enviado: trilha.enviado,
  }
}
