// Cenário da Serra: chão, asfalto, zebras, muretas, árvores, placas e largada.
import * as THREE from 'three'
import { caixa } from './carro3d'
import { LARGURA, MURETA, type Pista } from './pista'
import { sorteio, type Relevo } from './relevo'
import { arvores, asfalto, capim, grama, textura } from './texturas'

const MEIA = LARGURA / 2

/** Perfil (afastamento, altura) esticado ao longo de toda a pista. Da direita para a esquerda, a face fica para cima. */
function perfilNaPista(
  pista: Pista,
  relevo: Relevo,
  perfil: [number, number][],
  cor: (s: number, i: number) => THREE.Color,
  passo: number,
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
      if (j < n && i < l - 1) {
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

function criarChao(pista: Pista, relevo: Relevo) {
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
  const seco = new THREE.Color(0xe0c08a)
  const verde = new THREE.Color(0xb5b47c)
  const mata = new THREE.Color(0x6f7550)
  const cor = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const d = relevo.distancia(x, z)
    pos.setY(i, relevo.altura(x, z, d) - 0.03)
    uv.setXY(i, x / 9, z / 9)
    const mancha = 0.5 + 0.3 * Math.sin(x * 0.031 + 1) * Math.cos(z * 0.027) + 0.2 * Math.sin((x - z) * 0.071)
    cor.copy(verde).lerp(seco, mancha * 0.7).lerp(mata, Math.min(1, Math.max(0, (d - 60) / 200)))
    cor.toArray(cores, i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3))
  g.computeVertexNormals()
  const chao = new THREE.Mesh(
    g,
    new THREE.MeshLambertMaterial({
      map: grama(),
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
    m.computeBoundingSphere()
    cena.add(m)
  }
}

function plantar(cena: THREE.Object3D, pista: Pista, relevo: Relevo) {
  const r = sorteio(31)
  const mapa = arvores()
  const folha = new THREE.MeshLambertMaterial({ map: mapa, alphaTest: 0.28, side: THREE.DoubleSide })
  const pinheiros: { x: number; y: number; z: number; k: number }[] = []
  const redondas: typeof pinheiros = []
  for (let i = 0; i < 2600; i++) {
    const longe = r()
    const lado = (MURETA + 7 + longe ** 1.7 * 260) * (r() < 0.5 ? -1 : 1)
    const p = pista.ponto(r() * pista.volta, lado)
    if (relevo.distancia(p.x, p.z) < MURETA + 6) continue
    const l = { x: p.x, y: relevo.altura(p.x, p.z) - 0.3, z: p.z, k: 0.65 + r() * 0.7 }
    if (r() < 0.72) pinheiros.push(l)
    else redondas.push({ ...l, k: l.k * 0.8 })
  }
  espalhar(cena, cruzados(3, 7.5, 15, 0, 0.5), folha, pinheiros, true)
  espalhar(cena, cruzados(3, 9, 12, 0.5, 1), folha, redondas, true)

  const moitas: typeof pinheiros = []
  for (let i = 0; i < 7000; i++) {
    const lado = (MEIA + 1.8 + r() ** 1.5 * 16) * (r() < 0.5 ? -1 : 1)
    const p = pista.ponto(r() * pista.volta, lado)
    moitas.push({ x: p.x, y: relevo.altura(p.x, p.z) - 0.06, z: p.z, k: 0.5 + r() * 0.8 })
  }
  const mato = new THREE.MeshLambertMaterial({ map: capim(), alphaTest: 0.4, side: THREE.DoubleSide })
  espalhar(cena, cruzados(2, 1.1, 0.42, 0, 1), mato, moitas, false)
}

function placa(largura: number, altura: number, pintar: (g: CanvasRenderingContext2D) => void) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(largura, altura),
    new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: textura(256, 128, pintar) }),
  )
}

/** Começo de cada curva de verdade (raio menor que 200 m depois de um trecho mais aberto). */
export function comecosDeCurva(pista: Pista) {
  const curvas: { s: number; sentido: number }[] = []
  let livre = 0
  for (let s = 0; s < pista.volta; s += 4) {
    const c = pista.curvatura(s)
    if (Math.abs(c) < 1 / 260) livre += 4
    else if (Math.abs(c) > 1 / 200) {
      if (livre >= 60) curvas.push({ s, sentido: Math.sign(c) })
      livre = 0
    }
  }
  return curvas
}

export function criarCenario(cena: THREE.Scene, pista: Pista, relevo: Relevo) {
  cena.add(criarChao(pista, relevo))

  // Asfalto: a faixa por onde os carros passam é mais escura, com borracha
  const claro = new THREE.Color(0x8f8b88)
  const borracha = new THREE.Color(0x5d5a5a)
  const tom = new THREE.Color()
  const perfil: [number, number][] = [7, 5.2, 3.2, 1.2, -1.2, -3.2, -5.2, -7].map((x) => [x, 0.05])
  const trilho = (s: number) => Math.max(-3.6, Math.min(3.6, pista.curvatura(s) * -420))
  const rua = new THREE.Mesh(
    perfilNaPista(pista, relevo, perfil, (s, i) => {
      const d = Math.abs(perfil[i]![0] - trilho(s)) / 3.4
      return tom.copy(borracha).lerp(claro, Math.min(1, d))
    }, 4),
    new THREE.MeshStandardMaterial({ map: asfalto(), vertexColors: true, roughness: 0.82, metalness: 0 }),
  )
  rua.receiveShadow = true
  cena.add(rua)

  // Beira: linha branca nas retas e zebra nas curvas
  const branco = new THREE.Color(0xe9e6df)
  const vermelho = new THREE.Color(0xb3221c)
  const pintado = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })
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
      cores.setXYZ(i, c.r, c.g, c.b)
    }
    const beira = new THREE.Mesh(forma, pintado)
    beira.receiveShadow = true
    cena.add(beira)
  }

  // Muretas de metal, com ondulação, e os postes
  const aco = new THREE.MeshStandardMaterial({ color: 0xb4b8be, metalness: 0.75, roughness: 0.42, side: THREE.DoubleSide })
  const posicoes: { s: number; lado: number }[] = []
  for (const lado of [-1, 1]) {
    const m = lado * (MURETA + 1.1)
    const o = -lado * 0.09
    const onda: [number, number][] = [[m, 0.42], [m + o, 0.5], [m, 0.6], [m, 0.66], [m + o, 0.76], [m, 0.84]]
    const forma = perfilNaPista(pista, relevo, onda, () => branco, 4)
    const barra = new THREE.Mesh(forma, aco)
    cena.add(barra)
    for (let s = 0; s < pista.volta; s += 4) posicoes.push({ s, lado: m - o * 1.2 })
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

  plantar(cena, pista, relevo)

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
  const linha = new THREE.Mesh(
    new THREE.PlaneGeometry(LARGURA, 1.8).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: xadrez, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
  )
  linha.receiveShadow = true
  colocar(linha, 20, 0, 0.09)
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
    g.fillText('AUTÓDROMO DA SERRA', 0, 0, 680)
  })
  faixa.position.set(0, 6.6, 0.32)
  portico.add(faixa)
  portico.traverse((o) => {
    o.castShadow = true
  })
  colocar(portico, 20, 0, 0)
}
