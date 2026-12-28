// Desenho 3D do teste: formas simples, sem modelos prontos. O visual bonito vem depois.
import * as THREE from 'three'
import type { Carro } from './fisica'
import { LARGURA, MURETA, pontoNaPista, RETA, VOLTA } from './pista'

/** Faixa que acompanha o eixo da pista entre os afastamentos `de` e `ate`. */
function faixa(de: number, ate: number, altura: number, cor: (s: number) => THREE.Color, passo = 3) {
  const n = Math.ceil(VOLTA / passo)
  const pos: number[] = []
  const cores: number[] = []
  const uv: number[] = []
  for (let i = 0; i < n; i++) {
    const s0 = (i * VOLTA) / n
    const s1 = ((i + 1) * VOLTA) / n
    const c = cor(s0)
    const quina = [
      [s0, de], [s0, ate], [s1, ate],
      [s0, de], [s1, ate], [s1, de],
    ] as const
    for (const [s, lado] of quina) {
      const p = pontoNaPista(s, lado)
      pos.push(p.x, altura, p.z)
      cores.push(c.r, c.g, c.b)
      uv.push(lado / 7, s / 7)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

function textura(largura: number, altura: number, pintar: (g: CanvasRenderingContext2D) => void) {
  const tela = document.createElement('canvas')
  tela.width = largura
  tela.height = altura
  pintar(tela.getContext('2d')!)
  const t = new THREE.CanvasTexture(tela)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Granulado para o chão: ajuda a sentir a velocidade. */
function granulado(base: number, variacao: number) {
  const t = textura(128, 128, (g) => {
    const img = g.createImageData(128, 128)
    let semente = 7
    for (let i = 0; i < img.data.length; i += 4) {
      semente = (semente * 16807) % 2147483647
      const tom = base + ((semente % 1000) / 1000 - 0.5) * variacao
      img.data.set([tom, tom, tom, 255], i)
    }
    g.putImageData(img, 0, 0)
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

function caixa(l: number, a: number, c: number, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(l, a, c), material)
  m.position.set(x, y, z)
  return m
}

/** Perfil lateral (comprimento x altura) esticado na largura do carro. */
function perfil(pontos: [number, number][], largura: number, material: THREE.Material) {
  const forma = new THREE.Shape(pontos.map(([z, y]) => new THREE.Vector2(z, y)))
  const g = new THREE.ExtrudeGeometry(forma, {
    depth: largura - 0.16,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    bevelSegments: 2,
  })
  g.translate(0, 0, -(largura - 0.16) / 2)
  g.rotateY(-Math.PI / 2)
  return new THREE.Mesh(g, material)
}

function criarCarro() {
  const pintura = new THREE.MeshStandardMaterial({ color: 0x1596c4, metalness: 0.5, roughness: 0.28 })
  const vidro = new THREE.MeshStandardMaterial({ color: 0x10182c, metalness: 0.7, roughness: 0.12 })
  const preto = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.8 })
  const aro = new THREE.MeshStandardMaterial({ color: 0xc9ced8, metalness: 0.8, roughness: 0.3 })
  const lanterna = new THREE.MeshBasicMaterial({ color: 0x4a0a0a })
  const luzDeRe = new THREE.MeshBasicMaterial({ color: 0x8a9099 })

  const carro = new THREE.Group()
  const carroceria = new THREE.Group()
  carroceria.add(
    perfil([[-2.15, 0.32], [2.15, 0.32], [2.2, 0.62], [1.1, 0.84], [-1.5, 0.92], [-2.15, 0.86]], 1.86, pintura),
    perfil([[-1.45, 0.88], [0.75, 0.82], [0.05, 1.28], [-0.8, 1.3]], 1.56, vidro),
    caixa(1.3, 0.06, 0.8, pintura, 0, 1.33, -0.4),
    caixa(1.7, 0.07, 0.3, preto, 0, 1.0, -2.0),
    caixa(1.9, 0.2, 0.3, preto, 0, 0.36, -2.15),
    caixa(0.5, 0.14, 0.06, lanterna, -0.6, 0.72, -2.23),
    caixa(0.5, 0.14, 0.06, lanterna, 0.6, 0.72, -2.23),
    caixa(0.5, 0.07, 0.05, lanterna, 0, 1.0, -2.17),
    caixa(0.18, 0.12, 0.06, luzDeRe, -0.22, 0.72, -2.23),
    caixa(0.18, 0.12, 0.06, luzDeRe, 0.22, 0.72, -2.23),
  )
  carro.add(carroceria)

  const pneuForma = new THREE.CylinderGeometry(0.36, 0.36, 0.3, 20).rotateZ(Math.PI / 2)
  const aroForma = new THREE.CylinderGeometry(0.23, 0.23, 0.32, 10).rotateZ(Math.PI / 2)
  const rodas: { eixo: THREE.Group; roda: THREE.Group; frente: boolean }[] = []
  for (const [x, z] of [[-0.86, 1.3], [0.86, 1.3], [-0.86, -1.35], [0.86, -1.35]] as const) {
    const eixo = new THREE.Group()
    const roda = new THREE.Group()
    roda.add(new THREE.Mesh(pneuForma, preto), new THREE.Mesh(aroForma, aro), caixa(0.34, 0.08, 0.42, preto))
    eixo.position.set(x, 0.36, z)
    eixo.add(roda)
    carro.add(eixo)
    rodas.push({ eixo, roda, frente: z > 0 })
  }

  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 5.2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }),
  )
  sombra.position.y = 0.04
  carro.add(sombra)
  return { carro, carroceria, rodas, lanterna, luzDeRe }
}

function criarCenario(cena: THREE.Scene) {
  const meia = LARGURA / 2
  const asfalto = granulado(105, 70)
  const cinza = new THREE.Color(0x8d8f98)
  const branco = new THREE.Color(0xf2f2f2)
  const vermelho = new THREE.Color(0xc62f2f)
  const noChao = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })

  const grama = granulado(190, 90)
  grama.repeat.set(220, 220)
  const chao = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0x55823f, map: grama }),
  )
  chao.position.set(55, -0.05, RETA / 2)
  cena.add(chao)

  cena.add(
    new THREE.Mesh(
      faixa(-meia, meia, 0, () => cinza),
      new THREE.MeshLambertMaterial({ map: asfalto, vertexColors: true, side: THREE.DoubleSide }),
    ),
  )
  const reta = (s: number) => s % (VOLTA / 2) < RETA
  const zebra = (s: number) => (reta(s) ? branco : Math.floor(s / 3) % 2 ? vermelho : branco)
  cena.add(new THREE.Mesh(faixa(-meia - 0.9, -meia, 0.01, zebra), noChao))
  cena.add(new THREE.Mesh(faixa(meia, meia + 0.9, 0.01, zebra), noChao))

  const aco = new THREE.MeshLambertMaterial({ color: 0xb9bfca })
  for (const lado of [-MURETA - 1, MURETA + 1]) {
    for (let s = 0; s < VOLTA; s += 4) {
      const a = pontoNaPista(s, lado)
      const b = pontoNaPista(s + 4, lado)
      const trecho = caixa(0.2, 0.35, Math.hypot(b.x - a.x, b.z - a.z) + 0.05, aco, (a.x + b.x) / 2, 0.65, (a.z + b.z) / 2)
      trecho.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
      trecho.matrixAutoUpdate = false
      trecho.updateMatrix()
      cena.add(trecho)
    }
  }

  const troncos = 260
  const copa = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.6, 8, 7),
    new THREE.MeshLambertMaterial({ color: 0x2f5d33 }),
    troncos,
  )
  const molde = new THREE.Object3D()
  for (let i = 0; i < troncos; i++) {
    const fora = i % 3 !== 0
    const s = (i * VOLTA) / troncos + (i % 5)
    const p = pontoNaPista(s, fora ? MURETA + 7 + ((i * 13) % 30) : -MURETA - 6 - ((i * 7) % 8))
    const k = 0.8 + ((i * 17) % 10) / 14
    molde.position.set(p.x, 4 * k, p.z)
    molde.scale.setScalar(k)
    molde.updateMatrix()
    copa.setMatrixAt(i, molde.matrix)
  }
  cena.add(copa)

  // Placas de distância antes das duas curvas, para saber onde frear
  for (const inicio of [RETA, RETA + VOLTA / 2]) {
    for (const metros of [150, 100, 50]) {
      const p = pontoNaPista(inicio - metros, meia + 3)
      const rumo = pontoNaPista(inicio - metros).direcao
      const placa = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 1.6),
        new THREE.MeshBasicMaterial({
          side: THREE.DoubleSide,
          map: textura(128, 64, (g) => {
            g.fillStyle = '#fbbf24'
            g.fillRect(0, 0, 128, 64)
            g.fillStyle = '#0b0e1f'
            g.font = 'bold 44px sans-serif'
            g.textAlign = 'center'
            g.textBaseline = 'middle'
            g.fillText(String(metros), 64, 34)
          }),
        }),
      )
      placa.position.set(p.x, 1.8, p.z)
      placa.rotation.y = rumo + Math.PI
      cena.add(placa)
    }
  }

  const largada = textura(112, 16, (g) => {
    for (let x = 0; x < 14; x++)
      for (let y = 0; y < 2; y++) {
        g.fillStyle = (x + y) % 2 ? '#111' : '#fff'
        g.fillRect(x * 8, y * 8, 8, 8)
      }
  })
  largada.magFilter = THREE.NearestFilter
  const linha = new THREE.Mesh(
    new THREE.PlaneGeometry(LARGURA, 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: largada }),
  )
  linha.position.set(0, 0.02, 0)
  cena.add(linha)
}

export function criarCena(tela: HTMLCanvasElement, toque: boolean) {
  const desenhista = new THREE.WebGLRenderer({ canvas: tela, antialias: !toque, powerPreference: 'high-performance' })
  desenhista.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
  const cena = new THREE.Scene()
  cena.background = new THREE.Color(0x9cc4e8)
  cena.fog = new THREE.Fog(0x9cc4e8, 130, 520)
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 700)
  cena.add(new THREE.HemisphereLight(0xdcebff, 0x4a5a3a, 1.6))
  const sol = new THREE.DirectionalLight(0xfff0d0, 1.8)
  sol.position.set(-60, 80, 30)
  cena.add(sol)
  criarCenario(cena)
  const { carro, carroceria, rodas, lanterna, luzDeRe } = criarCarro()
  cena.add(carro)

  let rumo = 0
  let primeiro = true

  function redimensionar() {
    const l = window.innerWidth
    const a = window.innerHeight
    desenhista.setSize(l, a, false)
    camera.aspect = l / a
    camera.updateProjectionMatrix()
  }
  redimensionar()

  function desenhar(c: Carro, volante: number, angulo: number, freando: boolean, dt: number) {
    carro.position.set(c.x, 0, c.z)
    carro.rotation.y = c.direcao
    // A carroceria inclina na curva
    carroceria.rotation.z = THREE.MathUtils.clamp(c.u * c.giro * 0.0045, -0.08, 0.08)
    for (const r of rodas) {
      r.roda.rotation.x += (c.u * dt) / 0.36
      if (r.frente) r.eixo.rotation.y = -volante * angulo
    }
    // Freio: vermelho forte. Ré: branco.
    lanterna.color.set(freando ? 0xff4a36 : 0x4a0a0a)
    luzDeRe.color.set(c.marcha < 0 ? 0xffffff : 0x3a3f4a)

    // Câmera atrás do carro, acompanhando com um pequeno atraso
    const alvo = c.direcao + (Math.abs(c.u) > 4 ? Math.atan2(c.v, Math.abs(c.u)) * 0.5 : 0)
    const diferenca = Math.atan2(Math.sin(alvo - rumo), Math.cos(alvo - rumo))
    rumo += primeiro ? diferenca : diferenca * Math.min(1, dt * 6)
    primeiro = false
    const sen = Math.sin(rumo)
    const cos = Math.cos(rumo)
    const distancia = camera.aspect < 1 ? 10 : 7.2
    camera.position.set(c.x - sen * distancia, camera.aspect < 1 ? 3.8 : 2.8, c.z - cos * distancia)
    camera.lookAt(c.x + sen * 5, 1, c.z + cos * 5)
    const abertura = 60 + Math.min(18, Math.abs(c.u) * 0.26)
    if (Math.abs(camera.fov - abertura) > 0.1) {
      camera.fov = abertura
      camera.updateProjectionMatrix()
    }
    desenhista.render(cena, camera)
  }

  return { desenhar, redimensionar }
}
