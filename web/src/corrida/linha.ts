// Linha guia: traços no chão pelo caminho mais rápido. Verde: pode acelerar.
// Amarelo: tire o pé. Vermelho: freie.
import * as THREE from 'three'
import { linhaIdeal, velocidadeSegura } from './corrida'
import type { Pista } from './pista'
import type { Relevo } from './relevo'

const PASSO = 6
const VISIVEIS = 22

export function criarLinha(pista: Pista, relevo: Relevo) {
  const total = Math.floor(pista.volta / PASSO)
  const passo = pista.volta / total
  const seguras = Array.from({ length: total }, (_, i) => velocidadeSegura(pista, i * passo, 0.88))
  // Os primeiros traços se repetem no fim, para a linha não sumir na largada
  const n = total + VISIVEIS + 2
  const pos = new Float32Array(n * 12)
  const cores = new Float32Array(n * 12)
  const ordem: number[] = []
  for (let i = 0; i < n; i++) {
    let k = i * 12
    for (const ds of [0, 3.2])
      for (const l of [0.22, -0.22]) {
        const s = i * passo + ds
        const p = pista.ponto(s, linhaIdeal(pista, s) + l)
        pos.set([p.x, relevo.alturaDaPista(p.x, p.z) + 0.09, p.z], k)
        k += 3
      }
    const v = i * 4
    ordem.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const cor = new THREE.BufferAttribute(cores, 3).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('color', cor)
  g.setIndex(ordem)
  const malha = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  )
  malha.frustumCulled = false
  malha.visible = false

  const verde = new THREE.Color(0x2fd07a)
  const amarelo = new THREE.Color(0xf5b820)
  const vermelho = new THREE.Color(0xf0362c)
  return {
    malha,
    /** Mostra os traços à frente do carro, com a cor pela velocidade dele. */
    atualizar(s: number, u: number) {
      const primeiro = Math.floor(s / passo) + 1
      for (let i = primeiro; i < primeiro + VISIVEIS; i++) {
        // Daqui até o traço ainda dá para frear um pouco
        const chega = Math.sqrt(Math.max(0, u * u - 2 * 4 * (i - primeiro) * passo))
        const sobra = seguras[i % total]! - chega
        const c = sobra > 2 ? verde : sobra > -3 ? amarelo : vermelho
        for (let v = 0; v < 4; v++) c.toArray(cores, i * 12 + v * 3)
      }
      g.setDrawRange(primeiro * 6, VISIVEIS * 6)
      cor.clearUpdateRanges()
      cor.addUpdateRange(primeiro * 12, VISIVEIS * 12)
      cor.needsUpdate = true
    },
  }
}
