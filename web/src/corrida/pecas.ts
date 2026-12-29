// Peças que caem dos carros e ficam no asfalto: voam, quicam, rolam e podem ser chutadas por quem passa.
import * as THREE from 'three'

export interface Solta {
  /** Peça com a origem no meio dela. */
  objeto: THREE.Object3D
  /** Metade do tamanho em cada eixo. */
  meia: THREE.Vector3
}
export interface Passando { x: number; z: number; direcao: number; u: number; v: number }

interface Viva extends Solta {
  vel: THREE.Vector3
  gira: THREE.Vector3
  parada: boolean
  /** Segundos até poder levar outro chute. */
  folga: number
}

const EIXOS = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]
const CIMA = new THREE.Vector3(0, 1, 0)

export function criarPecas(cena: THREE.Object3D, quantas: number, cacos: number) {
  let vivas: Viva[] = []
  const v = new THREE.Vector3()
  const w = new THREE.Vector3()
  const giro = new THREE.Quaternion()
  const r = () => Math.random() - 0.5

  // Cacos de plástico, vidro e tinta: um triângulo cada
  const forma = new THREE.BufferGeometry()
  forma.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -0.6, 0.9, 0, -0.8, 0.1, 0, 1], 3))
  forma.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3))
  const caco = new THREE.InstancedMesh(forma, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.35, metalness: 0.1 }), cacos)
  caco.frustumCulled = false
  caco.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const molde = new THREE.Object3D()
  const lascas = Array.from({ length: cacos }, () => ({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, giro: 0, gira: 0, tam: 0.001, parada: true }))
  let vez = 0
  const guardar = (i: number) => {
    const l = lascas[i]!
    molde.position.set(l.x, l.y, l.z)
    molde.rotation.set(l.parada ? 0 : l.giro * 1.3, l.giro, l.parada ? 0 : l.giro * 0.7)
    molde.scale.setScalar(l.tam)
    molde.updateMatrix()
    caco.setMatrixAt(i, molde.matrix)
    caco.instanceMatrix.needsUpdate = true
  }
  lascas.forEach((_, i) => {
    guardar(i)
    caco.setColorAt(i, new THREE.Color(0))
  })
  cena.add(caco)

  function tirar(p: Viva) {
    cena.remove(p.objeto)
  }
  /** Altura do centro para a peça encostar no chão do jeito que está virada. */
  const apoio = (p: Viva) => EIXOS.reduce((s, e, i) => s + Math.abs(v.copy(e).applyQuaternion(p.objeto.quaternion).y) * p.meia.getComponent(i), 0)

  return {
    limpar() {
      vivas.forEach(tirar)
      vivas = []
      lascas.forEach((l, i) => {
        l.y = -50
        l.parada = true
        guardar(i)
      })
    },
    /** Põe uma peça no mundo. O objeto já vem no lugar em que estava no carro. */
    soltar(solta: Solta, vel: THREE.Vector3, jaCaida: boolean, chao: (x: number, z: number) => number) {
      const p: Viva = { ...solta, vel: vel.clone(), gira: new THREE.Vector3(r(), r(), r()).multiplyScalar(2 + vel.length() * 0.45), parada: false, folga: 0.6 }
      if (jaCaida) {
        // Caiu antes: já aparece deitada, um pouco adiante de onde soltou
        p.objeto.position.addScaledVector(vel, 0.8)
        const fino = p.meia.x < p.meia.y ? (p.meia.x < p.meia.z ? 0 : 2) : p.meia.y < p.meia.z ? 1 : 2
        p.objeto.quaternion.setFromUnitVectors(EIXOS[fino]!, CIMA).premultiply(giro.setFromAxisAngle(CIMA, Math.random() * 6.28))
        p.objeto.position.y = chao(p.objeto.position.x, p.objeto.position.z) + p.meia.getComponent(fino)
        p.parada = true
      }
      cena.add(p.objeto)
      vivas.push(p)
      // Cheio: some a mais antiga
      if (vivas.length > quantas) tirar(vivas.shift()!)
    },
    /** Espalha cacos no ponto da batida. */
    lascar(n: number, onde: THREE.Vector3, vx: number, vz: number, cores: THREE.Color[]) {
      for (let k = 0; k < n; k++) {
        const i = vez++ % cacos
        const leva = 0.25 + Math.random() * 0.6
        Object.assign(lascas[i]!, { x: onde.x + r() * 0.5, y: onde.y + r() * 0.3, z: onde.z + r() * 0.5, vx: vx * leva + r() * 5, vy: 1 + Math.random() * 3, vz: vz * leva + r() * 5, giro: r() * 6, gira: r() * 40, tam: 0.015 + Math.random() ** 2 * 0.045, parada: false })
        caco.setColorAt(i, cores[k % cores.length]!)
      }
      if (caco.instanceColor) caco.instanceColor.needsUpdate = true
    },
    atualizar(dt: number, chao: (x: number, z: number) => number, carros: Passando[]) {
      if (dt <= 0) return
      const passo = Math.min(dt, 0.05)
      lascas.forEach((l, i) => {
        if (l.parada) return
        l.vy -= 9.8 * passo
        l.x += l.vx * passo
        l.y += l.vy * passo
        l.z += l.vz * passo
        l.giro += l.gira * passo
        const piso = chao(l.x, l.z) + 0.075
        if (l.y < piso) {
          l.y = piso
          l.vy *= -0.3
          l.vx *= 0.55
          l.vz *= 0.55
          l.gira *= 0.5
          if (Math.abs(l.vy) < 0.4 && Math.hypot(l.vx, l.vz) < 0.5) l.parada = true
        }
        guardar(i)
      })
      for (const p of vivas) {
        const { position: q, quaternion } = p.objeto
        p.folga -= passo
        const piso = chao(q.x, q.z) + 0.06
        if (p.folga <= 0 && q.y - piso < 0.9)
          for (const c of carros) {
            const [dx, dz] = [q.x - c.x, q.z - c.z]
            if (dx * dx + dz * dz > 12) continue
            const [sen, cos] = [Math.sin(c.direcao), Math.cos(c.direcao)]
            const [lado, frente] = [dx * cos - dz * sen, dx * sen + dz * cos]
            if (Math.abs(lado) > 1.1 || Math.abs(frente) > 2.5 || Math.abs(c.u) < 1.5) continue
            // Chutada: sai na frente do carro e para o lado em que pegou
            const [vx, vz] = [c.u * sen + c.v * cos, c.u * cos - c.v * sen]
            const forca = 0.55 + Math.random() * 0.5
            const abre = Math.sign(lado || 1) * (1 + Math.abs(c.u) * 0.12)
            p.vel.set(vx * forca + cos * abre, 0.8 + Math.random() * Math.min(4, Math.abs(c.u) * 0.12), vz * forca - sen * abre)
            p.gira.set(r(), r(), r()).multiplyScalar(3 + Math.abs(c.u) * 0.5)
            p.parada = false
            p.folga = 0.35
            break
          }
        if (p.parada) continue
        p.vel.y -= 9.8 * passo
        q.addScaledVector(p.vel, passo)
        const anda = p.gira.length()
        if (anda > 0.01) quaternion.premultiply(giro.setFromAxisAngle(w.copy(p.gira).divideScalar(anda), anda * passo))
        const baixo = chao(q.x, q.z) + 0.06 + apoio(p)
        if (q.y > baixo) continue
        q.y = baixo
        if (p.vel.y < 0) {
          // Pancada no chão: quica um pouco e o giro muda
          const tranco = -p.vel.y
          p.vel.y = tranco > 1.2 ? tranco * 0.32 : 0
          if (tranco > 1.2) p.gira.multiplyScalar(0.6).addScaledVector(w.set(r(), r(), r()), tranco)
        }
        // Raspando: o atrito freia e a peça deita na face mais próxima
        const rapido = Math.hypot(p.vel.x, p.vel.z)
        const freia = Math.max(0, 1 - (6.5 * passo) / Math.max(rapido, 0.001))
        p.vel.x *= freia
        p.vel.z *= freia
        p.gira.multiplyScalar(Math.exp(-3.5 * passo))
        let melhor = 0
        let quanto = 0
        EIXOS.forEach((e, i) => {
          // A face larga pesa mais: peça comprida não para em pé
          const y = v.copy(e).applyQuaternion(quaternion).y / (0.15 + p.meia.getComponent(i))
          if (Math.abs(y) > Math.abs(quanto)) [quanto, melhor] = [y, i]
        })
        v.copy(EIXOS[melhor]!).applyQuaternion(quaternion)
        if (quanto < 0) v.negate()
        quaternion.premultiply(giro.setFromUnitVectors(v, CIMA).slerp(new THREE.Quaternion(), Math.exp(-7 * passo))).normalize()
        q.y = Math.min(q.y, chao(q.x, q.z) + 0.06 + apoio(p) + 0.02)
        if (rapido < 0.15 && p.vel.y === 0 && v.y > 0.995) p.parada = true
      }
    },
  }
}
