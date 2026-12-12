import { CORES_DO_CHEFE, LINHAS_DO_CHEFE } from '../lib/pixelArt/cenas/chefeRoxo'
import './Chefe.css'

// Desenho provisório: o chefão roxo do Caça-bugs, desenhado à mão no Pixelwright.
// Cada chefe ganha a própria arte na etapa C3.

/** Retângulos de 1 pixel de altura por cor (o SVG fica pequeno e nítido em qualquer escala). */
const RETANGULOS = LINHAS_DO_CHEFE.flatMap((linha, y) => {
  const saida: Array<{ x: number; y: number; w: number; cor: string }> = []
  let x = 0
  while (x < linha.length) {
    const ch = linha[x] ?? '.'
    let fim = x + 1
    while (fim < linha.length && linha[fim] === ch) fim++
    const cor = CORES_DO_CHEFE[ch]
    if (cor) saida.push({ x, y, w: fim - x, cor })
    x = fim
  }
  return saida
})

export type EstadoDoChefe = 'bloqueado' | 'pronto' | 'apanhando' | 'derrotado'

export function SpriteDoChefe({ estado = 'pronto', tamanho = 96 }: { estado?: EstadoDoChefe; tamanho?: number }) {
  return (
    <svg
      className={`chefe-sprite chefe-sprite-${estado}`}
      viewBox="0 0 32 32"
      width={tamanho}
      height={tamanho}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {RETANGULOS.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.cor} />
      ))}
    </svg>
  )
}

/** Barra de vida do chefe, de 0 a 1. */
export function VidaDoChefe({ vida, nome }: { vida: number; nome: string }) {
  const porcento = Math.round(vida * 100)
  return (
    <div className="chefe-vida" role="meter" aria-label={`Vida de ${nome}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={porcento}>
      <span className="chefe-vida-barra" style={{ width: `${porcento}%` }} />
    </div>
  )
}
