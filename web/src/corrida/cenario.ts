// Cenário de cada pista: chão, asfalto, zebras, muretas, árvores, placas e largada.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Circuito, Tema } from './circuitos'
import { criarAutodromo, tapete } from './autodromo'
import { beiraDosBoxes, BOXES, vagaDe } from './boxes'
import { LARGADA, NOMES } from './corrida'
import { comecosDeCurva, MEIA } from './curvas'
import type { Quebravel } from './estragoDaPista'
import { LARGURA, MURETA, type Pista } from './pista'
import { AGUA, sorteio, type Relevo } from './relevo'
import { materialDoFeixe, molhar, type Espelho } from './chuva'
import { arvores, asfalto, asfaltoRelevo, asperezaDe, caatinga, capim, coqueiros, fachadas, grama, letreiros, relevoDe, textura, TOTAL_DE_LETREIROS, vitrines } from './texturas'
import { SO_NA_TELA } from './sombra'

type Autodromo = ReturnType<typeof criarAutodromo>

/** Perfil (afastamento, altura) esticado ao longo de toda a pista. Da direita para a esquerda, a face fica para cima. */
function perfilNaPista(
  pista: Pista,
  relevo: Relevo,
  perfil: [number, number][],
  cor: (s: number, i: number) => THREE.Color,
  passo: number,
  vale: (s: number) => boolean = () => true,
) {
  const n = Math.round(pista.volta / passo)
  const pos: number[] = []
  const cores: number[] = []
  const uv: number[] = []
  const indices: number[] = []
  const l = perfil.length
  for (let j = 0; j <= n; j++) {
    const s = (j * pista.volta) / n
    perfil.forEach(([lado, alto], i) => {
      const p = pista.ponto(s, lado)
      const c = cor(s, i)
      pos.push(p.x, relevo.alturaDaPista(p.x, p.z) + alto, p.z)
      cores.push(c.r, c.g, c.b)
      uv.push(lado / 6, s / 6)
      if (j < n && i < l - 1 && vale(s)) {
        const a = j * l + i
        indices.push(a, a + l, a + 1, a + 1, a + l, a + l + 1)
      }
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function criarChao(pista: Pista, relevo: Relevo, tema: Tema, rico: boolean) {
  const desenho = grama(tema.chao.fundo, tema.chao.matiz)
  const celula = 12
  const margem = 560
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity]
  for (let s = 0; s < pista.volta; s += 20) {
    const p = pista.ponto(s)
    x0 = Math.min(x0, p.x)
    x1 = Math.max(x1, p.x)
    z0 = Math.min(z0, p.z)
    z1 = Math.max(z1, p.z)
  }
  const l = x1 - x0 + margem * 2
  const c = z1 - z0 + margem * 2
  const g = new THREE.PlaneGeometry(l, c, Math.round(l / celula), Math.round(c / celula)).rotateX(-Math.PI / 2)
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2)
  const pos = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  const cores = new Float32Array(pos.count * 3)
  const seco = new THREE.Color(tema.chao.seco)
  const verde = new THREE.Color(tema.chao.verde)
  const mata = new THREE.Color(tema.chao.longe)
  const cor = new THREE.Color()
  const areia = new THREE.Color(1.75, 1.6, 2.3)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const d = relevo.distancia(x, z)
    pos.setY(i, relevo.altura(x, z, d) - 0.03)
    uv.setXY(i, x / 9, z / 9)
    const mancha = 0.5 + 0.3 * Math.sin(x * 0.031 + 1) * Math.cos(z * 0.027) + 0.2 * Math.sin((x - z) * 0.071)
    cor.copy(verde).lerp(seco, mancha * 0.7).lerp(mata, Math.min(1, Math.max(0, (d - 60) / 200)))
    // Perto da água, só areia
    if (tema.relevo.mar !== undefined) cor.lerp(areia, Math.min(1, Math.max(0, (tema.relevo.mar + 22 - x) / 14)))
    // A luz dos postes chega um pouco na grama da beira
    if (tema.noite) cor.multiplyScalar(1 + 1.6 * Math.exp(-((d / 24) ** 2)))
    cor.toArray(cores, i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3))
  g.computeVertexNormals()
  const chao = new THREE.Mesh(
    g,
    new THREE.MeshLambertMaterial({
      map: desenho,
      ...(rico ? { normalMap: relevoDe(desenho, 2.2) } : {}),
      vertexColors: true,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 8,
    }),
  )
  chao.receiveShadow = true
  return chao
}

/** Dois ou três planos cruzados, com as normais para cima para a luz ficar suave. */
function cruzados(planos: number, largura: number, altura: number, u0: number, u1: number) {
  const pos: number[] = []
  const uv: number[] = []
  const nor: number[] = []
  const indices: number[] = []
  for (let i = 0; i < planos; i++) {
    const a = (i * Math.PI) / planos
    const x = (Math.cos(a) * largura) / 2
    const z = (Math.sin(a) * largura) / 2
    pos.push(-x, 0, -z, x, 0, z, x, altura, z, -x, altura, -z)
    uv.push(u0, 0, u1, 0, u1, 1, u0, 1)
    for (let k = 0; k < 4; k++) nor.push(0, 1, 0)
    indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  return g
}

/** Espalha cópias em blocos: os que estão fora da tela não são desenhados. */
function espalhar(
  cena: THREE.Object3D,
  forma: THREE.BufferGeometry,
  material: THREE.Material,
  lugares: { x: number; y: number; z: number; k: number }[],
  sombra: boolean,
  soNaTela = false,
) {
  const blocos = new Map<string, typeof lugares>()
  for (const l of lugares) {
    const chave = `${Math.floor(l.x / 170)},${Math.floor(l.z / 170)}`
    const bloco = blocos.get(chave)
    if (bloco) bloco.push(l)
    else blocos.set(chave, [l])
  }
  const molde = new THREE.Object3D()
  const tom = new THREE.Color()
  const r = sorteio(77)
  for (const bloco of blocos.values()) {
    const m = new THREE.InstancedMesh(forma, material, bloco.length)
    bloco.forEach((l, i) => {
      molde.position.set(l.x, l.y, l.z)
      molde.rotation.y = r() * 3.14
      molde.scale.set(l.k * (0.85 + r() * 0.3), l.k, l.k * (0.85 + r() * 0.3))
      molde.updateMatrix()
      m.setMatrixAt(i, molde.matrix)
      m.setColorAt(i, tom.setScalar(0.75 + r() * 0.4))
    })
    m.castShadow = sombra
    if (soNaTela) m.layers.set(SO_NA_TELA)
    m.computeBoundingSphere()
    cena.add(m)
  }
}

const vento = { value: 0 }
/** Balança as pontas das plantas; a raiz fica parada. */
function aoVento(m: THREE.MeshLambertMaterial, forca: number) {
  m.onBeforeCompile = (s) => {
    s.uniforms['vento'] = vento
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float vento;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float fase = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.09;
      float sopra = sin(vento * 1.6 + fase) + 0.5 * sin(vento * 3.7 + fase * 2.1);
      transformed.xz += vec2(0.8, 0.5) * sopra * position.y * position.y * ${forca.toFixed(4)};`)
  }
  m.customProgramCacheKey = () => `vento ${forca}`
}

function plantar(cena: THREE.Object3D, pista: Pista, relevo: Relevo, tema: Tema, obra: Autodromo) {
  const seca = tema.plantas.quais === 'caatinga'
  const r = sorteio(31)
  const praia = tema.plantas.quais === 'coqueiros'
  const mapa = seca ? caatinga() : praia ? coqueiros() : arvores()
  const folha = new THREE.MeshLambertMaterial({ map: mapa, alphaTest: 0.28, side: THREE.DoubleSide })
  aoVento(folha, 0.0016)
  const pinheiros: { x: number; y: number; z: number; k: number }[] = []
  const redondas: typeof pinheiros = []
  for (let i = 0; i < tema.plantas.arvores; i++) {
    const longe = r()
    const lado = (MURETA + 7 + longe ** 1.7 * 260) * (r() < 0.5 ? -1 : 1)
    const p = pista.ponto(r() * pista.volta, lado)
    if (relevo.distancia(p.x, p.z) < MURETA + 6 || obra.ocupado(p.x, p.z, 4)) continue
    const l = { x: p.x, y: relevo.altura(p.x, p.z) - 0.3, z: p.z, k: 0.65 + r() * 0.7 }
    // Nada nasce na água nem na areia molhada
    if (praia && l.y < AGUA + 1.3) continue
    if (r() < (seca ? 0.35 : praia ? 0.6 : 0.72)) pinheiros.push(l)
    else redondas.push({ ...l, k: l.k * 0.8 })
  }
  espalhar(cena, seca ? cruzados(2, 4.2, 6.6, 0, 0.5) : praia ? cruzados(3, 9.5, 12.5, 0, 0.5) : cruzados(3, 7.5, 15, 0, 0.5), folha, pinheiros, true)
  espalhar(cena, seca ? cruzados(3, 6, 5.4, 0.5, 1) : praia ? cruzados(3, 5.5, 3.8, 0.5, 1) : cruzados(3, 9, 12, 0.5, 1), folha, redondas, true)

  const moitas: typeof pinheiros = []
  for (let i = 0; i < tema.plantas.capim; i++) {
    const lado = (MEIA + 1.8 + r() ** 1.5 * 16) * (r() < 0.5 ? -1 : 1)
    const s = r() * pista.volta
    if (obra.limpo(s, lado)) continue
    const p = pista.ponto(s, lado)
    if (obra.ocupado(p.x, p.z, 0)) continue
    moitas.push({ x: p.x, y: relevo.altura(p.x, p.z) - 0.06, z: p.z, k: 0.5 + r() * 0.8 })
  }
  const mato = new THREE.MeshLambertMaterial({ map: capim(), alphaTest: 0.4, side: THREE.DoubleSide })
  aoVento(mato, 0.16)
  espalhar(cena, cruzados(2, 1.1, 0.42, 0, 1), mato, moitas, false, true)
}

/** Mar: uma chapa que brilha com o sol, com ondas que andam. */
function criarMar() {
  const n = 256
  const r = sorteio(8)
  const ondas = Array.from({ length: 26 }, () => ({ x: Math.round((r() - 0.5) * 16), y: Math.round((r() - 0.5) * 16), f: r() * 6.28 }))
  const relevo = textura(n, n, (g) => {
    const d = g.createImageData(n, n)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        let [a, b] = [0, 0]
        for (const o of ondas) {
          const c = Math.cos(((x * o.x + y * o.y) / n) * Math.PI * 2 + o.f)
          a += c * o.x
          b += c * o.y
        }
        d.data.set([128 + a * 1.5, 128 + b * 1.5, 255, 255], (y * n + x) * 4)
      }
    g.putImageData(d, 0, 0)
  })
  relevo.colorSpace = THREE.NoColorSpace
  relevo.wrapS = relevo.wrapT = THREE.RepeatWrapping
  relevo.repeat.set(170, 170)
  const mar = new THREE.Mesh(
    new THREE.PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2).translate(-1200, AGUA, 0),
    new THREE.MeshPhongMaterial({ color: 0x0f7fa6, specular: 0x9fb4b8, shininess: 90, fog: false, normalMap: relevo, normalScale: new THREE.Vector2(0.45, 0.45) }),
  )
  mar.onBeforeRender = () => {
    const t = performance.now() / 1000
    relevo.offset.set((t * 0.05) % 1, (t * 0.031) % 1)
  }
  return mar
}

function caixa(l: number, a: number, c: number, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, a, c), material)
  m.position.set(x, y, z)
  return m
}

/** Junta muitos retângulos em uma forma só. */
function juntarPlanos() {
  const pos: number[] = []
  const uv: number[] = []
  const ordem: number[] = []
  return {
    /** `n` é para onde o retângulo olha. */
    por(c: THREE.Vector3, n: THREE.Vector3, l: number, a: number, u0: number, u1: number, v0: number, v1: number) {
      const k = pos.length / 3
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        pos.push(c.x + (n.z * x * l) / 2, c.y + (y * a) / 2, c.z - (n.x * x * l) / 2)
        uv.push(x < 0 ? u0 : u1, y < 0 ? v0 : v1)
      }
      ordem.push(k, k + 1, k + 2, k, k + 2, k + 3)
    },
    forma() {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      g.setIndex(ordem)
      return g
    },
  }
}

/** Prédios em volta da pista da cidade: caixas com janelas acesas, longe do asfalto. */
function construir(cena: THREE.Object3D, pista: Pista, relevo: Relevo, obra: Autodromo, rico: boolean) {
  const r = sorteio(63)
  const fachada = fachadas()
  const lugares: { x: number; z: number; l: number; f: number; a: number; giro: number; dentro: number }[] = []
  for (let i = 0; i < 2600 && lugares.length < 320; i++) {
    const fora = MURETA + 20 + r() ** 1.6 * 230
    const sinal = r() < 0.5 ? -1 : 1
    const p = pista.ponto(r() * pista.volta, fora * sinal)
    const l = 14 + r() * 14
    const f = 14 + r() * 14
    const folga = Math.hypot(l, f) / 2
    if (relevo.distancia(p.x, p.z) < MURETA + 7 + folga || obra.ocupado(p.x, p.z, folga)) continue
    if (lugares.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < folga + Math.hypot(o.l, o.f) / 2)) continue
    lugares.push({ x: p.x, z: p.z, l, f, a: 12 + r() ** 2 * 60 + Math.min(30, fora * 0.12), giro: p.direcao, dentro: sinal })
  }
  // Uma forma só para todos: cada face repete as janelas conforme o tamanho
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const cores: number[] = []
  const caixaBase = new THREE.BoxGeometry(1, 1, 1).toNonIndexed()
  const molde = new THREE.Object3D()
  const v = new THREE.Vector3()
  const tom = new THREE.Color()
  for (const o of lugares) {
    molde.position.set(o.x, relevo.altura(o.x, o.z) - 3 + o.a / 2, o.z)
    molde.scale.set(o.l, o.a, o.f)
    molde.rotation.y = o.giro
    molde.updateMatrix()
    tom.setHSL(0.55 + r() * 0.15, 0.15, 0.65 + r() * 0.3)
    const inicio = Math.floor(r() * 32) / 32
    const p = caixaBase.getAttribute('position')
    const n = caixaBase.getAttribute('normal')
    const t = caixaBase.getAttribute('uv')
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(molde.matrix)
      pos.push(v.x, v.y, v.z)
      const cima = Math.abs(n.getY(i)) > 0.5
      const largura = Math.abs(n.getX(i)) > 0.5 ? o.f : o.l
      v.fromBufferAttribute(n, i).applyQuaternion(molde.quaternion)
      nor.push(v.x, v.y, v.z)
      // O teto usa um cantinho escuro da textura
      uv.push(cima ? 0.003 : (t.getX(i) * Math.round(largura / 3)) / 8, cima ? 0.001 : inicio + (t.getY(i) * Math.round(o.a / 3.2)) / 32)
      cores.push(tom.r, tom.g, tom.b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3))
  const parede = { map: fachada.cor, emissiveMap: fachada.luz, emissive: 0xffffff, emissiveIntensity: 1.15, vertexColors: true }
  // Os vidros são o que há de mais escuro no desenho: lisos, refletem o céu; tijolo e laje são ásperos
  const material = rico
    ? new THREE.MeshStandardMaterial({ ...parede, normalMap: relevoDe(fachada.cor, 2), roughnessMap: asperezaDe(fachada.cor, (b) => (b < 0.1 ? 0.12 : 0.9)) })
    : new THREE.MeshLambertMaterial(parede)
  cena.add(new THREE.Mesh(g, material))

  // Vitrines no térreo e letreiros na parede que dá para a pista
  const lojas = juntarPlanos()
  const neon = juntarPlanos()
  lugares.forEach((o, i) => {
    if (relevo.distancia(o.x, o.z) > 95) return
    // Lado da pista: para a esquerda do prédio se ele está à direita dela
    const n = new THREE.Vector3(Math.cos(o.giro) * o.dentro, 0, -Math.sin(o.giro) * o.dentro)
    const onde = new THREE.Vector3(o.x, 0, o.z).addScaledVector(n, o.l / 2 + 0.12)
    onde.y = relevo.altura(o.x, o.z)
    const vaos = Math.max(2, Math.round(o.f / 5))
    const comeco = Math.floor(r() * 8) / 8
    lojas.por(onde.clone().setY(onde.y + 2.1), n, o.f, 4.6, comeco, comeco + vaos / 8, 0, 1)
    if (i % 2) return
    const qual = Math.floor(r() * TOTAL_DE_LETREIROS)
    const largura = Math.min(o.f * 0.86, 15)
    neon.por(onde.clone().setY(onde.y + 6.4 + r() * 3), n, largura, largura / 4, 0, 1, 1 - (qual + 1) / TOTAL_DE_LETREIROS, 1 - qual / TOTAL_DE_LETREIROS)
  })
  // Painéis de frente para quem corre
  const vezes = Math.round(pista.volta / 130)
  const estacas: THREE.Vector3[] = []
  for (let i = 0; i < vezes; i++) {
    const lado = (i % 2 ? 1 : -1) * (MURETA + 7.5)
    const p = pista.ponto(60 + (i * pista.volta) / vezes, lado)
    if (relevo.distancia(p.x, p.z) < MURETA + 6 || obra.ocupado(p.x, p.z, 5)) continue
    if (lugares.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < Math.hypot(o.l, o.f) / 2 + 4)) continue
    const y = relevo.altura(p.x, p.z)
    const giro = p.direcao + Math.PI + (i % 2 ? -0.3 : 0.3)
    const n = new THREE.Vector3(Math.sin(giro), 0, Math.cos(giro))
    const qual = i % TOTAL_DE_LETREIROS
    neon.por(new THREE.Vector3(p.x, y + 6, p.z), n, 10, 2.5, 0, 1, 1 - (qual + 1) / TOTAL_DE_LETREIROS, 1 - qual / TOTAL_DE_LETREIROS)
    for (const d of [-3.6, 3.6]) estacas.push(new THREE.Vector3(p.x + n.z * d - n.x * 0.2, y + 2.4, p.z - n.x * d - n.z * 0.2))
  }
  cena.add(
    new THREE.Mesh(lojas.forma(), new THREE.MeshBasicMaterial({ map: vitrines(), color: new THREE.Color(0.95, 0.88, 0.76), side: THREE.DoubleSide })),
    new THREE.Mesh(neon.forma(), new THREE.MeshBasicMaterial({ map: letreiros(), color: new THREE.Color(1.9, 1.9, 1.9), side: THREE.FrontSide })),
  )
  const hastes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 6.4, 6), new THREE.MeshLambertMaterial({ color: 0x3a3e4a }), estacas.length)
  estacas.forEach((e, i) => hastes.setMatrixAt(i, new THREE.Matrix4().makeTranslation(e)))
  cena.add(hastes)
}

/** Distância entre postes: perto de 36 m, com um número par deles para a volta fechar certinho. */
const entrePostes = (pista: Pista) => pista.volta / (2 * Math.round(pista.volta / 72))
/** Quanto a luz dos postes clareia o chão em `s` e `lado` (0 a 1). */
function luzDoPoste(pista: Pista, s: number, lado: number) {
  const vao = entrePostes(pista)
  const i = Math.round(s / vao)
  const poste = (i % 2 ? 1 : -1) * 6.5
  return Math.exp(-(((s - i * vao) / 11) ** 2) - ((lado - poste) / 10) ** 2)
}

/** Trecho em que o prédio dos boxes fica no lugar da mureta. */
const naGaragem = (s: number) => s > BOXES.vaga - BOXES.entre * 1.5 && s < BOXES.vaga + BOXES.entre * (BOXES.vagas + 0.5)

function iluminar(cena: THREE.Object3D, pista: Pista, relevo: Relevo) {
  const vao = entrePostes(pista)
  const n = Math.round(pista.volta / vao)
  const metal = new THREE.MeshLambertMaterial({ color: 0x4a4f5c })
  const hastes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.14, 9, 6).translate(0, 4.5, 0), metal, n)
  const bracos = new THREE.InstancedMesh(new THREE.BoxGeometry(5, 0.12, 0.14).translate(-2.5, 9, 0), metal, n)
  const lampadas = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.1, 0.12, 0.4).translate(-4.8, 8.9, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.5, 1.6), fog: false }),
    n,
  )
  const feixes = new THREE.InstancedMesh(new THREE.ConeGeometry(4.6, 8.8, 20, 1, true).translate(-4.8, 4.5, 0), materialDoFeixe(0xffd9a0, 0.2), n)
  const molde = new THREE.Object3D()
  for (let i = 0; i < n; i++) {
    const sinal = i % 2 ? 1 : -1
    // Na frente das garagens, a luz vem do prédio
    if (sinal > 0 && naGaragem(i * vao)) {
      for (const m of [hastes, bracos, lampadas, feixes]) m.setMatrixAt(i, molde.matrix.makeScale(0, 0, 0))
      continue
    }
    const p = pista.ponto(i * vao, sinal * (MURETA + 1.8))
    molde.position.set(p.x, relevo.alturaDaPista(p.x, p.z), p.z)
    // O braço aponta para dentro da pista
    molde.rotation.y = p.direcao + (sinal > 0 ? Math.PI : 0)
    molde.updateMatrix()
    for (const m of [hastes, bracos, lampadas, feixes]) m.setMatrixAt(i, molde.matrix)
  }
  feixes.renderOrder = 4
  cena.add(hastes, bracos, lampadas, feixes)
}

function placa(largura: number, altura: number, pintar: (g: CanvasRenderingContext2D) => void) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: textura(256, 128, pintar) })
  // Por trás é chapa lisa, e não o desenho ao contrário
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(0.19, 0.2, 0.21);')
  }
  m.customProgramCacheKey = () => 'placa'
  return new THREE.Mesh(new THREE.PlaneGeometry(largura, altura), m)
}

export function criarCenario(cena: THREE.Object3D, circuito: Circuito, relevo: Relevo, espelho: Espelho, rico: boolean) {
  const { nome, pista, tema } = circuito
  cena.add(criarChao(pista, relevo, tema, rico))
  const obra = criarAutodromo(cena, circuito, relevo, rico)
  const aceso = new THREE.Color(1, 0.8, 0.52)

  // Asfalto: a faixa por onde os carros passam é mais escura, com borracha
  const claro = new THREE.Color(0x8f8b88)
  const borracha = new THREE.Color(0x5d5a5a)
  const tom = new THREE.Color()
  const perfil: [number, number][] = [7, 5.2, 3.2, 1.2, -1.2, -3.2, -5.2, -7].map((x) => [x, 0.05])
  const trilho = (s: number) => Math.max(-3.6, Math.min(3.6, pista.curvatura(s) * -420))
  const rua = new THREE.Mesh(
    perfilNaPista(pista, relevo, perfil, (s, i) => {
      const d = Math.abs(perfil[i]![0] - trilho(s)) / 3.4
      tom.copy(borracha).lerp(claro, Math.min(1, d))
      if (!tema.noite) return tom
      const luz = 1 + 9 * luzDoPoste(pista, s, perfil[i]![0])
      return tom.setRGB(tom.r * luz * aceso.r, tom.g * luz * aceso.g, tom.b * luz * aceso.b)
    }, 4),
    new THREE.MeshStandardMaterial({ map: asfalto(), vertexColors: true, roughness: 0.82, metalness: 0 }),
  )
  rua.receiveShadow = true
  if (!tema.chuva) {
    rua.material.normalMap = asfaltoRelevo()
    rua.material.normalMap.repeat.setScalar(5)
    rua.material.normalScale.setScalar(rico ? 0.7 : 0.4)
    // Pedra clara é áspera; o piche entre elas brilha um pouco
    if (rico) {
      rua.material.roughnessMap = asperezaDe(rua.material.map!, (b) => 0.45 + b * 0.8)
      rua.material.roughness = 1
    }
  }
  if (tema.chuva) molhar(rua.material, espelho, true)
  cena.add(rua)
  rua.onBeforeRender = () => {
    vento.value = (performance.now() / 1000) % 3600
  }

  // Boxes: o mesmo asfalto, mais claro porque passa pouca gente
  const doBox = (s: number, lado: number) => {
    const luz = tema.noite ? 1 + 5 * luzDoPoste(pista, s, 6.5 * Math.sign(lado)) + (naGaragem(s) ? 2.5 : 0) : 1.08
    return tom.copy(claro).multiplyScalar(luz)
  }
  const box = new THREE.Mesh(tapete(pista, relevo, BOXES.de, BOXES.ate, () => MEIA + 0.9, (s) => Math.max(MEIA + 0.9, beiraDosBoxes(pista, s)), 0.045, { colunas: 5, cor: doBox }), rua.material)
  box.receiveShadow = true
  cena.add(box)

  // Tinta no chão: vagas dos boxes, faixa de rolagem e as marcas da largada
  const tinta: THREE.BufferGeometry[] = []
  const risco = (s0: number, s1: number, a: number, b: number) => tinta.push(tapete(pista, relevo, s0, s1, () => a, () => b, 0.075, { colunas: 1 }))
  for (let k = 0; k < BOXES.vagas; k++) {
    const s = BOXES.vaga + k * BOXES.entre
    const [a, b] = [BOXES.meio - 1.6, BOXES.meio + 1.6]
    for (const l of [a, b]) risco(s - 3.4, s + 3.4, l - 0.07, l + 0.07)
    for (const d of [-3.4, 3.4]) risco(s + d - 0.07, s + d + 0.07, a, b)
  }
  // A vaga do jogador é a última, pintada de ciano
  const minha = vagaDe(BOXES.vagas - 1)
  const azul = new THREE.Mesh(tapete(pista, relevo, minha - 3.3, minha + 3.3, () => BOXES.meio - 1.5, () => BOXES.meio + 1.5, 0.07, { colunas: 1 }), new THREE.MeshStandardMaterial({ color: 0x0fa3bd, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }))
  azul.receiveShadow = true
  cena.add(azul)
  for (let s = BOXES.de + BOXES.rampa; s < BOXES.ate - BOXES.rampa; s += 6) risco(s, s + 3, 12.1, 12.25)
  NOMES.forEach((_, i) => {
    const [s, l] = [LARGADA - 5 - i * 8 + 2.5, i % 2 ? 2.8 : -2.8]
    risco(s, s + 0.16, l - 1.3, l + 1.3)
    for (const d of [-1.3, 1.3]) risco(s - 1.6, s, l + d - 0.08, l + d + 0.08)
  })
  const pintura = new THREE.Mesh(mergeGeometries(tinta), new THREE.MeshStandardMaterial({ color: tema.noite ? 0xa8a49c : 0xdedbd2, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }))
  pintura.receiveShadow = true
  if (tema.chuva) molhar(pintura.material, espelho)
  cena.add(pintura)

  // Remendos: pedaços em que o asfalto foi refeito
  const r = sorteio(53)
  const remendos = Array.from({ length: Math.round(pista.volta / 75) }, () => {
    const [s, l, c, a] = [r() * pista.volta, (r() - 0.5) * 9, 4 + r() * 22, 1.4 + r() * 2.4]
    return tapete(pista, relevo, s, s + c, () => l - a / 2, () => l + a / 2, 0.055, { colunas: 1 })
  })
  const remendo = new THREE.Mesh(
    mergeGeometries(remendos),
    new THREE.MeshStandardMaterial({ color: 0x26262a, transparent: true, opacity: 0.28, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, depthWrite: false }),
  )
  remendo.receiveShadow = true
  if (!tema.chuva) cena.add(remendo)

  // Beira: linha branca nas retas e zebra nas curvas
  const branco = new THREE.Color(0xe9e6df)
  const vermelho = new THREE.Color(0xb3221c)
  const pintado = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })
  if (tema.chuva) molhar(pintado, espelho)
  for (const lado of [-1, 1]) {
    const forma = perfilNaPista(
      pista,
      relevo,
      lado > 0 ? [[MEIA + 1, 0.05], [MEIA - 0.05, 0.075]] : [[-MEIA + 0.05, 0.075], [-MEIA - 1, 0.05]],
      () => branco,
      1.5,
    ).toNonIndexed()
    // Cada trecho de 1,5 m tem uma cor só, para a zebra ficar bem marcada
    const cores = forma.getAttribute('color')
    for (let i = 0; i < cores.count; i++) {
      const trecho = Math.floor(i / 6)
      const curva = Math.abs(pista.curvatura(trecho * 1.5)) > 1 / 280
      const c = curva && Math.floor(trecho / 2) % 2 ? vermelho : branco
      // À noite, a beira também clareia embaixo dos postes
      const luz = tema.noite ? 0.6 + 2.4 * luzDoPoste(pista, trecho * 1.5, lado * MEIA) : 1
      cores.setXYZ(i, c.r * luz, c.g * luz, c.b * luz)
    }
    const beira = new THREE.Mesh(forma, pintado)
    beira.receiveShadow = true
    cena.add(beira)
  }

  // Muretas de metal, com ondulação, e os postes
  const aco = new THREE.MeshStandardMaterial({ color: 0xb4b8be, metalness: 0.75, roughness: 0.42, side: THREE.DoubleSide })
  const posicoes: { s: number; lado: number }[] = []
  const barras: Quebravel['barras'] = []
  for (const lado of [-1, 1]) {
    const m = lado * (MURETA + 1.1)
    const o = -lado * 0.09
    const onda: [number, number][] = [[m, 0.42], [m + o, 0.5], [m, 0.6], [m, 0.66], [m + o, 0.76], [m, 0.84]]
    const forma = perfilNaPista(pista, relevo, onda, () => branco, 4, (s) => lado < 0 || !naGaragem(s))
    const barra = new THREE.Mesh(forma, aco)
    cena.add(barra)
    barras.push({ malha: barra, lado, onda })
    for (let s = 0; s < pista.volta; s += 4) if (lado < 0 || !naGaragem(s)) posicoes.push({ s, lado: m - o * 1.2 })
  }
  const postes = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.12, 1, 0.12),
    new THREE.MeshLambertMaterial({ color: 0x77736d }),
    posicoes.length,
  )
  const molde = new THREE.Object3D()
  posicoes.forEach(({ s, lado }, i) => {
    const p = pista.ponto(s, lado)
    molde.position.set(p.x, relevo.alturaDaPista(p.x, p.z) + 0.38, p.z)
    molde.updateMatrix()
    postes.setMatrixAt(i, molde.matrix)
  })
  cena.add(postes)

  plantar(cena, pista, relevo, tema, obra)
  if (tema.relevo.mar !== undefined) cena.add(criarMar())
  if (tema.noite) {
    construir(cena, pista, relevo, obra, rico)
    iluminar(cena, pista, relevo)
  }

  // Placas de distância e setas nas curvas
  const colocar = (o: THREE.Object3D, s: number, lado: number, alto: number) => {
    const p = pista.ponto(s, lado)
    o.position.set(p.x, relevo.alturaDaPista(p.x, p.z) + alto, p.z)
    o.rotation.y = p.direcao + Math.PI
    cena.add(o)
  }
  for (const curva of comecosDeCurva(pista)) {
    const fora = curva.sentido > 0 ? 1 : -1
    for (const metros of [150, 100, 50]) {
      colocar(
        placa(2.4, 1.2, (g) => {
          g.fillStyle = '#f4f1e8'
          g.fillRect(0, 0, 256, 128)
          g.fillStyle = '#1b1b1f'
          g.font = 'bold 92px sans-serif'
          g.textAlign = 'center'
          g.textBaseline = 'middle'
          g.fillText(String(metros), 128, 70)
        }),
        curva.s - metros,
        fora * (MEIA + 4),
        1.5,
      )
    }
    for (const d of [30, 48, 66]) {
      const seta = placa(3, 1.5, (g) => {
        g.fillStyle = '#b3221c'
        g.fillRect(0, 0, 256, 128)
        g.strokeStyle = '#f7f4ec'
        g.lineWidth = 26
        g.lineJoin = 'miter'
        for (const x of [70, 160]) {
          g.beginPath()
          g.moveTo(x + curva.sentido * 26, 16)
          g.lineTo(x - curva.sentido * 26, 64)
          g.lineTo(x + curva.sentido * 26, 112)
          g.stroke()
        }
      })
      colocar(seta, curva.s + d, fora * (MURETA + 2), 1.9)
    }
  }

  // Largada: linha quadriculada e pórtico
  const xadrez = textura(256, 32, (g) => {
    for (let x = 0; x < 16; x++)
      for (let y = 0; y < 2; y++) {
        g.fillStyle = (x + y) % 2 ? '#141414' : '#efece4'
        g.fillRect(x * 16, y * 16, 16, 16)
      }
  })
  xadrez.magFilter = THREE.NearestFilter
  // A faixa acompanha a inclinação da pista, de uma beira à outra
  const forma = new THREE.PlaneGeometry(LARGURA + 0.4, 2.4, 14, 4)
  const pos = forma.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const p = pista.ponto(20 + pos.getY(i), pos.getX(i))
    pos.setXYZ(i, p.x, relevo.alturaDaPista(p.x, p.z) + 0.085, p.z)
  }
  forma.computeVertexNormals()
  const linha = new THREE.Mesh(
    forma,
    new THREE.MeshStandardMaterial({ map: xadrez, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }),
  )
  linha.receiveShadow = true
  if (tema.chuva) molhar(linha.material, espelho)
  cena.add(linha)
  const portico = new THREE.Group()
  const escuro = new THREE.MeshStandardMaterial({ color: 0x23262e, roughness: 0.6, metalness: 0.4 })
  portico.add(caixa(0.5, 7, 0.5, escuro, -9.5, 3.5), caixa(0.5, 7, 0.5, escuro, 9.5, 3.5), caixa(19.5, 1.6, 0.6, escuro, 0, 6.6))
  const faixa = placa(17, 1.3, (g) => {
    g.fillStyle = '#0b0e1f'
    g.fillRect(0, 0, 256, 128)
    g.fillStyle = '#22d3ee'
    g.font = 'bold 84px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.setTransform(0.36, 0, 0, 1.15, 128, 68)
    g.fillText(nome.toUpperCase(), 0, 0, 680)
  })
  faixa.position.set(0, 6.6, 0.32)
  portico.add(faixa)
  portico.traverse((o) => {
    o.castShadow = true
  })
  colocar(portico, 20, 0, 0)
  return { barras, postes: { malha: postes, lugares: posicoes }, pilhas: obra.pilhas } satisfies Quebravel
}
