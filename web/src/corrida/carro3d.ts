// Carro provisório, feito de formas simples. O modelo realista entra na etapa 4.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { textura } from './texturas'

export function caixa(l: number, a: number, c: number, material: THREE.Material, x = 0, y = 0, z = 0) {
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

/** Junta as peças do mesmo material numa só: menos trabalho para o celular. */
function juntar(pecas: THREE.Mesh[]) {
  const porMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>()
  for (const p of pecas) {
    p.updateMatrix()
    const g = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry
    const lista = porMaterial.get(p.material as THREE.Material) ?? []
    lista.push(g.applyMatrix4(p.matrix))
    porMaterial.set(p.material as THREE.Material, lista)
  }
  return [...porMaterial].map(([material, formas]) => new THREE.Mesh(mergeGeometries(formas), material))
}

export function criarCarro(cor: number) {
  const pintura = new THREE.MeshStandardMaterial({ color: cor, metalness: 0.55, roughness: 0.25 })
  const vidro = new THREE.MeshStandardMaterial({ color: 0x10182c, metalness: 0.7, roughness: 0.12 })
  const preto = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.8 })
  const aro = new THREE.MeshStandardMaterial({ color: 0xc9ced8, metalness: 0.8, roughness: 0.3 })
  const lanterna = new THREE.MeshBasicMaterial({ color: 0x4a0a0a })
  const luzDeRe = new THREE.MeshBasicMaterial({ color: 0x8a9099 })

  const carro = new THREE.Group()
  const carroceria = new THREE.Group()
  carroceria.add(...juntar([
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
  ]))
  carro.add(carroceria)

  const pneuForma = new THREE.CylinderGeometry(0.36, 0.36, 0.3, 20).rotateZ(Math.PI / 2)
  const aroForma = new THREE.CylinderGeometry(0.23, 0.23, 0.32, 10).rotateZ(Math.PI / 2)
  const rodas: { eixo: THREE.Group; roda: THREE.Group; frente: boolean }[] = []
  for (const [x, z] of [[-0.86, 1.3], [0.86, 1.3], [-0.86, -1.35], [0.86, -1.35]] as const) {
    const eixo = new THREE.Group()
    const roda = new THREE.Group()
    roda.add(...juntar([new THREE.Mesh(pneuForma.clone(), preto), new THREE.Mesh(aroForma.clone(), aro), caixa(0.34, 0.08, 0.42, preto)]))
    eixo.position.set(x, 0.36, z)
    eixo.add(roda)
    carro.add(eixo)
    rodas.push({ eixo, roda, frente: z > 0 })
  }

  carro.traverse((o) => {
    o.castShadow = true
  })
  // Sombra de contato, bem embaixo do carro
  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 5.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: textura(64, 128, (g) => {
        g.filter = 'blur(7px)'
        g.fillStyle = '#000000b0'
        g.fillRect(12, 14, 40, 100)
      }),
    }),
  )
  sombra.position.y = 0.05
  carro.add(sombra)
  return { carro, carroceria, rodas, lanterna, luzDeRe }
}
