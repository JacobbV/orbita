import { desenhoDoChefe } from '../lib/desenhoDoChefe'
import './Chefe.css'

// Cada chefe tem o desenho feito à mão no Pixelwright (src/arte/chefes.ts), achado pelo nome.
// Chefe sem desenho próprio usa o chefão roxo do Caça-bugs.

export type EstadoDoChefe = 'bloqueado' | 'pronto' | 'apanhando' | 'derrotado'

export function SpriteDoChefe({
  nome,
  estado = 'pronto',
  tamanho = 96,
}: {
  nome?: string
  estado?: EstadoDoChefe
  tamanho?: number
}) {
  const desenho = desenhoDoChefe(nome)
  return (
    <svg
      className={`chefe-sprite chefe-sprite-${estado}`}
      viewBox={`0 0 ${desenho.lado} ${desenho.lado}`}
      width={tamanho}
      height={tamanho}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {desenho.retangulos.map((r) => (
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
