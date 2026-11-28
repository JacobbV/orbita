import { useMemo } from 'react'
import { figuraRetangulos, LADO_FIGURA } from '../../arte/jogos'

/** Planeta ou monstro em pixel art, para as cartas da memória. */
export function Figura({ id, tamanho = 48, rotulo = '' }: { id: number; tamanho?: number; rotulo?: string }) {
  const retangulos = useMemo(() => figuraRetangulos(id), [id])
  return (
    <svg
      {...(rotulo ? { role: 'img', 'aria-label': rotulo } : { 'aria-hidden': true })}
      viewBox={`0 0 ${LADO_FIGURA} ${LADO_FIGURA}`}
      width={tamanho}
      height={tamanho}
      shapeRendering="crispEdges"
    >
      {retangulos.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.cor} />
      ))}
    </svg>
  )
}
