// Sombra em duas camadas: uma bem nítida, só em volta do carro, e outra larga para o resto da pista.
// No celular existe só a larga.
import * as THREE from 'three'

/** Camadas de objetos. A câmera do jogo vê 0 e 1; sombra, espelhos e reflexos veem 0 e 2. */
export const SO_NA_TELA = 1
export const SO_NO_REFLEXO = 2

export function verLeve(camera: THREE.Camera) {
  camera.layers.set(0)
  camera.layers.enable(SO_NO_REFLEXO)
}

// A segunda luz existe só para guardar a sombra larga: a conta de luz é feita uma vez.
const inicio = THREE.ShaderChunk.lights_fragment_begin.indexOf('getDirectionalLightInfo( directionalLight, directLight );')
const fim = THREE.ShaderChunk.lights_fragment_begin.indexOf('RE_Direct(', inicio)
const fimDaLinha = THREE.ShaderChunk.lights_fragment_begin.indexOf(';', fim) + 1
if (inicio > 0 && fim > 0) {
  const c = THREE.ShaderChunk.lights_fragment_begin
  const le = (n: number) => `getShadow( directionalShadowMap[ ${n} ], directionalLightShadows[ ${n} ].shadowMapSize, directionalLightShadows[ ${n} ].shadowIntensity, directionalLightShadows[ ${n} ].shadowBias, directionalLightShadows[ ${n} ].shadowRadius, vDirectionalShadowCoord[ ${n} ] )`
  THREE.ShaderChunk.lights_fragment_begin = `${c.slice(0, inicio)}
    #if NUM_DIR_LIGHT_SHADOWS == 2 && defined( USE_SHADOWMAP )
      #if UNROLLED_LOOP_INDEX == 0
        getDirectionalLightInfo( directionalLight, directLight );
        if ( directLight.visible && receiveShadow ) {
          vec2 naBeira = abs( vDirectionalShadowCoord[ 0 ].xy - 0.5 ) * 2.0;
          float larga = smoothstep( 0.8, 0.96, max( naBeira.x, naBeira.y ) );
          float sombra = larga < 1.0 ? ${le(0)} : 1.0;
          if ( larga > 0.0 ) sombra = mix( sombra, ${le(1)}, larga );
          directLight.color *= sombra;
        }
        ${c.slice(fim, fimDaLinha)}
      #endif
    #else
    ${c.slice(inicio, fimDaLinha)}
    #endif
  ${c.slice(fimDaLinha)}`
}

export function criarSol(toque: boolean) {
  const perto = new THREE.DirectionalLight()
  const luzes = [perto]
  const montar = (l: THREE.DirectionalLight, area: number, lado: number, folga: number) => {
    l.castShadow = true
    l.shadow.mapSize.setScalar(lado)
    Object.assign(l.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 1, far: 420 })
    l.shadow.bias = -0.0006
    l.shadow.normalBias = folga
    verLeve(l.shadow.camera)
  }
  if (toque) montar(perto, 45, 1024, 0.05)
  else {
    montar(perto, 21, 2048, 0.02)
    const longe = new THREE.DirectionalLight()
    montar(longe, 95, 2048, 0.06)
    longe.shadow.autoUpdate = false
    luzes.push(longe)
  }
  const direcao = new THREE.Vector3()
  let quadro = 0
  let semSombra = false
  const levar = (l: THREE.DirectionalLight, x: number, y: number, z: number, adiante: number, sen: number, cos: number, salto: number) => {
    // Anda em saltos, para a borda da sombra não tremer
    l.target.position.set(Math.round((x + sen * adiante) / salto) * salto, y, Math.round((z + cos * adiante) / salto) * salto)
    l.position.copy(l.target.position).addScaledVector(direcao, 200)
  }
  return {
    luzes,
    direcao,
    pintar(cor: THREE.ColorRepresentation, forca: number) {
      for (const l of luzes) {
        l.color.set(cor)
        l.intensity = forca
        l.castShadow = forca > 0 && !semSombra
      }
      // Sem lua, a primeira luz fica apagada, à espera de um raio
      if (luzes[1]) luzes[1].visible = luzes[1].castShadow
      quadro = 0
    },
    seguir(lugar: THREE.Vector3, rumo: number) {
      const [sen, cos] = [Math.sin(rumo), Math.cos(rumo)]
      const longe = luzes[1]
      if (!longe?.visible) return levar(perto, lugar.x, lugar.y, lugar.z, 25, sen, cos, 6)
      levar(perto, lugar.x, lugar.y, lugar.z, 7, sen, cos, 2)
      // A sombra larga muda pouco: basta desenhar um quadro sim e outro não
      if (quadro++ % 2) return
      levar(longe, lugar.x, lugar.y, lugar.z, 55, sen, cos, 6)
      longe.shadow.needsUpdate = true
    },
    ligada: () => perto.castShadow,
    /** Clarão de um raio, na noite sem lua. */
    clarao(forca: number) {
      perto.intensity = forca
    },
    apagar() {
      semSombra = true
      for (const l of luzes) l.castShadow = false
      if (luzes[1]) luzes[1].visible = false
    },
  }
}
