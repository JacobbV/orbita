import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import '../pages/Slides.css'
import './VisorDePdf.css'

/**
 * Lê a apostila em PDF só na tela (canvas): sem barra de download, sem menu do
 * botão direito, sem impressão e com a marca-d'água de quem está lendo por cima.
 * Não impede print de tela nem foto do celular.
 */
export function VisorDePdf({
  carregar,
  titulo,
  marca,
}: {
  carregar: () => Promise<ArrayBuffer>
  titulo: string
  marca: string | null
}) {
  const [documento, setDocumento] = useState<PDFDocumentProxy | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [telaCheia, setTelaCheia] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  // A função de carregar muda a cada desenho da tela; o PDF só deve ser baixado uma vez.
  const [carregarInicial] = useState(() => carregar)

  useEffect(() => {
    let ativo = true
    let doc: PDFDocumentProxy | null = null
    ;(async () => {
      try {
        const [pdfjs, worker, dados] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
          carregarInicial(),
        ])
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default
        doc = await pdfjs.getDocument({ data: new Uint8Array(dados) }).promise
        if (ativo) setDocumento(doc)
      } catch {
        if (ativo) setErro('Não foi possível abrir a apostila.')
      }
    })()
    return () => {
      ativo = false
      void doc?.destroy()
    }
  }, [carregarInicial])

  useEffect(() => {
    const aoMudar = () => setTelaCheia(document.fullscreenElement === caixa.current)
    document.addEventListener('fullscreenchange', aoMudar)
    return () => document.removeEventListener('fullscreenchange', aoMudar)
  }, [])

  async function alternarTelaCheia() {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await caixa.current?.requestFullscreen?.()
  }

  if (erro) return <p className="cartao aula-vazio" role="alert">{erro}</p>
  if (!documento) return <p className="cartao aula-vazio" role="status">Carregando a apostila…</p>

  return (
    <div className="visor-pdf" ref={caixa}>
      <div className="palco-barra">
        <button type="button" className="botao botao-primario slides-tela-cheia" onClick={alternarTelaCheia}>
          {telaCheia ? 'Sair da tela cheia' : 'Ler em tela cheia'}
        </button>
        <span className="visor-pdf-paginas">{documento.numPages} páginas</span>
      </div>
      <div className="visor-pdf-moldura" onContextMenu={(e) => e.preventDefault()} onDragStart={(e) => e.preventDefault()}>
        <div className="visor-pdf-rolagem" role="document" aria-label={titulo} tabIndex={0}>
          {Array.from({ length: documento.numPages }, (_, i) => (
            <PaginaDoPdf key={i} documento={documento} numero={i + 1} />
          ))}
        </div>
        {marca ? (
          <div className="slides-marca" aria-hidden="true" data-testid="marca-dagua">
            {Array.from({ length: 80 }, (_, i) => (
              <span key={i}>{marca}</span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** Desenha a página só quando ela se aproxima da tela, para não pesar com PDFs grandes. */
function PaginaDoPdf({ documento, numero }: { documento: PDFDocumentProxy; numero: number }) {
  const caixa = useRef<HTMLDivElement>(null)
  const tela = useRef<HTMLCanvasElement>(null)
  const [proporcao, setProporcao] = useState(1.414)
  const [visivel, setVisivel] = useState(typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const el = caixa.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const obs = new IntersectionObserver((entradas) => {
      if (entradas.some((e) => e.isIntersecting)) {
        setVisivel(true)
        obs.disconnect()
      }
    }, { rootMargin: '600px 0px' })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    if (!visivel) return
    let cancelado = false
    let tarefa: { cancel: () => void } | null = null
    void documento.getPage(numero).then((pagina) => {
      const base = pagina.getViewport({ scale: 1 })
      if (cancelado) return
      setProporcao(base.height / base.width)
      const largura = caixa.current?.clientWidth || 800
      const escala = (largura / base.width) * Math.min(window.devicePixelRatio || 1, 2)
      const viewport = pagina.getViewport({ scale: escala })
      const canvas = tela.current
      const contexto = canvas?.getContext('2d')
      if (!canvas || !contexto) return
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      const render = pagina.render({ canvasContext: contexto, viewport })
      tarefa = render
      void render.promise.catch(() => {})
    })
    return () => {
      cancelado = true
      tarefa?.cancel()
    }
  }, [documento, numero, visivel])

  return (
    <div ref={caixa} className="visor-pdf-pagina" style={{ aspectRatio: `1 / ${proporcao}` }}>
      <canvas ref={tela} aria-label={`Página ${numero}`} />
    </div>
  )
}
