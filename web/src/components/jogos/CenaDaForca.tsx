import { useEffect, useRef, useState } from 'react'
import { ALTURA, LARGURA } from '../../lib/pixelArt/canvas'
import { carregarArteDaForca, desenharCenaDaForca, type ArteDaForca } from '../../lib/pixelArt/cenas/forca'
import { PoolDeParticulas } from '../../lib/pixelArt/particulas'

interface Props {
  erros: number
  mascara: (string | null)[]
  palavraNumero: number
  pontos: number
  ganhou: boolean
}

/** Cena em pixels da Forca: estação, astronauta e cabo que se rompe a cada erro. */
export function CenaDaForca({ erros, mascara, palavraNumero, pontos, ganhou }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const dados = useRef({ erros, mascara, palavraNumero, pontos, ganhou })
  const arte = useRef<ArteDaForca>({ fundo: null, estacao: null, astronauta: null })
  const [particulas] = useState(() => new PoolDeParticulas(80, 3))

  useEffect(() => {
    dados.current = { erros, mascara, palavraNumero, pontos, ganhou }
  })

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d') ?? null
    if (!ctx) return
    let ativo = true
    carregarArteDaForca().then((a) => {
      if (ativo) arte.current = a
    })
    let quadro = 0
    let antes = performance.now()
    let t = 0
    let errosVistos = dados.current.erros
    let tremorAte = 0
    let acertoAte = 0
    let acertou = dados.current.ganhou
    const ciclo = (agora: number) => {
      const dt = Math.min(0.05, (agora - antes) / 1000)
      antes = agora
      t += dt
      const d = dados.current
      if (d.erros > errosVistos) tremorAte = t + 0.3
      errosVistos = d.erros
      if (d.ganhou && !acertou) acertoAte = t + 0.8
      acertou = d.ganhou
      particulas.passo(dt)
      desenharCenaDaForca(
        ctx,
        { erros: d.erros, mascara: d.mascara, palavraNumero: d.palavraNumero, pontos: d.pontos, tempo: t, tremor: t < tremorAte ? 2 : 0, brilhoDeAcerto: t < acertoAte ? 1 : 0 },
        particulas,
        arte.current,
      )
      quadro = requestAnimationFrame(ciclo)
    }
    quadro = requestAnimationFrame(ciclo)
    return () => {
      ativo = false
      cancelAnimationFrame(quadro)
    }
  }, [particulas])

  return (
    <canvas
      ref={canvas}
      className="forca-cena"
      width={LARGURA}
      height={ALTURA}
      role="img"
      aria-label={`Astronauta preso à estação por um cabo. ${6 - erros} de 6 elos inteiros.`}
    />
  )
}
