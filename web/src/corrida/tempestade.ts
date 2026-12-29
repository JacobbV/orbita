// Raios da chuva muito forte: quando caem, para que lado, o clarão e quanto o trovão demora.
import * as THREE from 'three'

export function criarTempestade(sortear = Math.random) {
  /** x: para que lado; y: desenho sorteado; z: força do risco; w: clarão nas nuvens e na pista. */
  const desenho = new THREE.Vector4()
  const direcao = new THREE.Vector3(0, 1, 0)
  let espera = 4
  let idade = Infinity
  let forca = 1
  let atraso: number | null = null
  return {
    recomecar() {
      espera = 3 + sortear() * 3
      idade = Infinity
      atraso = null
      desenho.set(0, 0, 0, 0)
    },
    /** `calma`: quem pediu menos movimento vê só um clarão fraco, sem piscar. */
    avancar(dt: number, rumo: number, calma: boolean) {
      espera -= dt
      idade += dt
      if (espera <= 0) {
        // Quase sempre à frente do carro, onde dá para ver
        const lado = rumo + (sortear() - 0.5) * (sortear() < 0.75 ? 1.5 : 6.2)
        desenho.x = Math.atan2(Math.sin(lado), Math.cos(lado))
        desenho.y = Math.floor(sortear() * 900)
        direcao.set(Math.sin(lado), 0.55, Math.cos(lado)).normalize()
        forca = 0.55 + sortear() * 0.45
        atraso = 0.5 + (1 - forca) * 5
        idade = 0
        espera = 7 + sortear() * 11
      }
      const pulso = (de: number, some: number) => (idade < de ? 0 : Math.exp(-(idade - de) * some))
      // No máximo dois lampejos por raio, com folga entre um raio e outro
      const luz = idade > 2 ? 0 : calma ? 0.35 * Math.min(1, idade * 5) * Math.exp(-idade * 3) : forca * Math.min(1.1, 0.65 * pulso(0, 11) + pulso(0.17, 5.5))
      desenho.z = calma ? 0 : luz
      desenho.w = luz
      return { desenho, direcao }
    },
    trovao() {
      const a = atraso
      atraso = null
      return a
    },
  }
}
