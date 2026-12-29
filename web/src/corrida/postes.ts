// Luz dos postes à noite. Só os três mais perto do carro acendem de verdade; os outros são desenho.
// É ela que dá o brilho e a sombra do carro: cada um passa, ilumina e fica para trás.
import * as THREE from 'three'
import { BOXES } from './boxes'
import { MURETA, type Pista } from './pista'
import type { Relevo } from './relevo'
import { verLeve } from './sombra'

const BRACO = 4.8
const ALTO = 8.9
/** Distância entre postes: perto de 36 m, com um número par deles para a volta fechar certinho. */
export const entrePostes = (pista: Pista) => pista.volta / (2 * Math.round(pista.volta / 72))
/** Trecho em que o prédio dos boxes fica no lugar da mureta. */
export const naGaragem = (s: number) => s > BOXES.vaga - BOXES.entre * 1.5 && s < BOXES.vaga + BOXES.entre * (BOXES.vagas + 0.5)

export interface Poste {
  /** Pé do poste. */
  x: number
  y: number
  z: number
  /** Para onde o braço aponta. */
  giro: number
  /** Onde fica a lâmpada. */
  lampada: [number, number, number]
}

/** Todos os postes da volta, na ordem. Na frente das garagens não há poste: a luz vem do prédio. */
export function acharPostes(pista: Pista, relevo: Relevo): (Poste | null)[] {
  const vao = entrePostes(pista)
  return Array.from({ length: Math.round(pista.volta / vao) }, (_, i) => {
    const sinal = i % 2 ? 1 : -1
    if (sinal > 0 && naGaragem(i * vao)) return null
    const p = pista.ponto(i * vao, sinal * (MURETA + 1.8))
    const y = relevo.alturaDaPista(p.x, p.z)
    // O braço aponta para dentro da pista
    const giro = p.direcao + (sinal > 0 ? Math.PI : 0)
    return { x: p.x, y, z: p.z, giro, lampada: [p.x - BRACO * Math.cos(giro), y + ALTO, p.z + BRACO * Math.sin(giro)] }
  })
}

const FORCA = 95

export function criarLuzDosPostes(leve: boolean) {
  const luzes = Array.from({ length: leve ? 1 : 3 }, () => {
    const l = new THREE.SpotLight(0xffd2a0, 0, 34, 1.12, 0.85, 1.7)
    l.visible = false
    if (!leve) {
      l.castShadow = true
      l.shadow.mapSize.setScalar(1024)
      l.shadow.bias = -0.002
      l.shadow.normalBias = 0.03
      l.shadow.camera.near = 1
      l.shadow.autoUpdate = false
      verLeve(l.shadow.camera)
    }
    return { l, qual: -1 }
  })
  let postes: (Poste | null)[] = []
  let vao = 36
  let quadro = 0
  return {
    luzes: luzes.map((x) => x.l),
    /** Pista nova. Sem lista, é dia. */
    montar(lista: (Poste | null)[], entre: number) {
      postes = lista
      vao = entre
      for (const x of luzes) {
        x.qual = -1
        x.l.visible = lista.length > 0
      }
    },
    seguir(s: number) {
      const n = postes.length
      if (!n) return
      quadro++
      const meio = Math.round(s / vao)
      const quais = (leve ? [0] : [-1, 0, 1]).map((d) => (meio + d + n) % n)
      for (const q of quais) {
        if (luzes.some((x) => x.qual === q)) continue
        const livre = luzes.find((x) => !quais.includes(x.qual))!
        livre.qual = q
        const p = postes[q]
        if (!p) continue
        livre.l.position.set(...p.lampada)
        livre.l.target.position.set(p.lampada[0], p.y, p.lampada[2])
        livre.l.target.updateMatrixWorld()
      }
      luzes.forEach(({ l, qual }, i) => {
        const volta = n * vao
        const d = Math.abs(((s - qual * vao + volta * 1.5) % volta) - volta / 2) / vao
        // Apaga aos poucos antes de passar para o próximo poste, sem salto
        l.intensity = postes[qual] ? FORCA * (1 - THREE.MathUtils.smoothstep(d, leve ? 0.3 : 0.95, leve ? 0.5 : 1.5)) : 0
        if (!leve) l.shadow.needsUpdate = l.intensity > 0 && (d < 0.7 || quadro % 3 === i)
      })
    },
  }
}
