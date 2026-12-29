// A equipe dos boxes: quatro mecânicos por carro, um em cada roda. Esperam
// afastados e chegam perto enquanto o pneu é trocado.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BOXES, naFaixa, TROCA, vagaDe } from './boxes'
import type { Participante } from './corrida'
import type { Pista } from './pista'
import type { Relevo } from './relevo'

/** Uma pessoa agachada, olhando para +z, com a pistola na mão. */
function boneco() {
  const partes: THREE.BufferGeometry[] = []
  const por = (g: THREE.BufferGeometry, cor: number, x: number, y: number, z: number, gira = 0) => {
    const s = g.toNonIndexed().rotateX(gira).translate(x, y, z)
    const c = new THREE.Color(cor)
    const n = s.getAttribute('position').count
    s.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => c.toArray()).flat(), 3))
    partes.push(s)
  }
  const [macacao, escuro, capacete, pele] = [0x17203f, 0x14151a, 0x22d3ee, 0x8a5a3a]
  // Pernas dobradas, botas, tronco inclinado, braços esticados e capacete
  for (const l of [-0.13, 0.13]) {
    por(new THREE.CapsuleGeometry(0.075, 0.3, 3, 8), macacao, l, 0.42, 0.08, 1.35)
    por(new THREE.CapsuleGeometry(0.062, 0.28, 3, 8), macacao, l, 0.23, 0.2)
    por(new THREE.BoxGeometry(0.11, 0.09, 0.26), escuro, l, 0.045, 0.25)
    por(new THREE.CapsuleGeometry(0.05, 0.36, 3, 8), macacao, l * 1.35, 0.78, 0.3, 1.25)
    por(new THREE.SphereGeometry(0.055, 8, 6), escuro, l * 0.9, 0.7, 0.54)
  }
  por(new THREE.CapsuleGeometry(0.17, 0.34, 4, 10), macacao, 0, 0.74, 0.02, 0.35)
  por(new THREE.BoxGeometry(0.36, 0.07, 0.3), capacete, 0, 0.7, 0, 0.35)
  por(new THREE.SphereGeometry(0.075, 8, 6), pele, 0, 1.08, 0.18)
  por(new THREE.SphereGeometry(0.15, 14, 10), capacete, 0, 1.17, 0.14)
  por(new THREE.BoxGeometry(0.22, 0.07, 0.08), escuro, 0, 1.17, 0.26)
  por(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8), 0xe0a010, 0, 0.7, 0.68, Math.PI / 2)
  return mergeGeometries(partes)
}

export function criarMecanicos(cena: THREE.Object3D) {
  const malha = new THREE.InstancedMesh(boneco(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), BOXES.vagas * 4)
  malha.castShadow = true
  malha.frustumCulled = false
  malha.visible = false
  cena.add(malha)
  const molde = new THREE.Object3D()
  return (participantes: Participante[], pista: Pista, relevo: Relevo) => {
    let n = 0
    participantes.forEach((p, i) => {
      const vaga = vagaDe(i)
      // Aparecem quando o carro da casa entra na faixa e somem depois que ele vai embora
      if (!naFaixa(pista, p.s, p.lado) || Math.abs(p.carro.u) > 30) return
      const trabalhando = p.trocando > 0 && p.trocando < TROCA - 0.15
      for (const adiante of [1.32, -1.32])
        for (const l of [-1, 1]) {
          const longe = trabalhando ? 1.62 : l > 0 ? 2.35 : 1.95
          const s = trabalhando ? p.s + adiante : vaga + adiante * (p.pronto ? 1.6 : 1.3)
          const lado = (trabalhando ? p.lado : BOXES.meio) + l * longe
          const q = pista.ponto(s, lado)
          molde.position.set(q.x, relevo.alturaDaPista(q.x, q.z) + 0.05, q.z)
          // Virados para o carro: o lado cresce para a direita, que é -x quando a pista aponta para +z
          molde.rotation.y = q.direcao + (l > 0 ? Math.PI / 2 : -Math.PI / 2)
          molde.position.y += trabalhando ? Math.sin(p.trocando * 22 + adiante) * 0.012 : 0
          molde.updateMatrix()
          malha.setMatrixAt(n++, molde.matrix)
        }
    })
    malha.count = n
    malha.visible = n > 0
    if (n) malha.instanceMatrix.needsUpdate = true
  }
}
