// O cenário refletido na lataria: a pista em volta do carro, desenhada em um cubo, uma face por quadro.
import * as THREE from 'three'
import { verLeve } from './sombra'

/** O chão muda pouco e o céu também: os lados são refeitos mais vezes. */
const ORDEM = [0, 1, 4, 5, 3, 0, 1, 4, 5, 2]

/** Lido pelo material da lataria: a imagem em volta, a força do brilho e se está ligado. */
export const EM_VOLTA = {
  emVolta: { value: null as THREE.Texture | null },
  forcaEmVolta: { value: 1 },
  temEmVolta: { value: 0 },
  /** Relógio das gotas de chuva na lataria; zero é tempo seco. */
  gotas: { value: 0 },
}

export function criarReflexo(desenhista: THREE.WebGLRenderer) {
  const imagem = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const cubo = new THREE.CubeCamera(0.3, 420, imagem)
  cubo.coordinateSystem = desenhista.coordinateSystem
  cubo.updateCoordinateSystem()
  const faces = cubo.children as THREE.PerspectiveCamera[]
  faces.forEach(verLeve)
  EM_VOLTA.emVolta.value = imagem.texture
  let quadro = 0
  return {
    /** Pista nova: refaz tudo no próximo quadro. */
    recomecar() {
      quadro = 0
    },
    desenhar(cena: THREE.Scene, carro: THREE.Object3D) {
      EM_VOLTA.forcaEmVolta.value = cena.environmentIntensity
      EM_VOLTA.temEmVolta.value = 1
      cubo.position.copy(carro.position)
      cubo.position.y += 0.75
      cubo.updateMatrixWorld()
      const [sombra, visivel] = [desenhista.shadowMap.autoUpdate, carro.visible]
      desenhista.shadowMap.autoUpdate = false
      carro.visible = false
      for (const f of quadro === 0 ? [0, 1, 2, 3, 4, 5] : [ORDEM[quadro % ORDEM.length]!]) {
        desenhista.setRenderTarget(imagem, f)
        desenhista.clear()
        desenhista.render(cena, faces[f]!)
      }
      quadro++
      desenhista.setRenderTarget(null)
      carro.visible = visivel
      desenhista.shadowMap.autoUpdate = sombra
    },
    desligar() {
      EM_VOLTA.temEmVolta.value = 0
      quadro = 0
    },
  }
}
