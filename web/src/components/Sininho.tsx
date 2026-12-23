import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import {
  CONFERIR_A_CADA_MS,
  lerAvisosPorEmail,
  marcarAvisosLidos,
  meusAvisos,
  mudarAvisosPorEmail,
  naoLidos,
  tituloDoAviso,
  type AvisoDoSininho,
} from '../lib/avisos'
import { quando } from '../lib/recados'
import './Sininho.css'

/** Sino em pixel (desenho próprio do projeto). */
function IconeDoSino() {
  return (
    <svg width="20" height="20" viewBox="0 0 10 10" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="4" y="0" width="2" height="1" fill="currentColor" />
      <rect x="3" y="1" width="4" height="1" fill="currentColor" />
      <rect x="2" y="2" width="6" height="4" fill="currentColor" />
      <rect x="1" y="6" width="8" height="1" fill="currentColor" />
      <rect x="0" y="7" width="10" height="1" fill="currentColor" />
      <rect x="4" y="8" width="2" height="2" fill="currentColor" />
    </svg>
  )
}

/**
 * Sininho do aluno no topo: recados do professor, avisos para a turma e
 * respostas aos recados da COPED. Confere a cada minuto, ao trocar de tela e
 * ao voltar para a aba. Abrir marca tudo como lido.
 */
export function Sininho() {
  const [avisos, setAvisos] = useState<AvisoDoSininho[] | null>(null)
  const [aberto, setAberto] = useState(false)
  // Os que eram novos quando o aluno abriu: continuam destacados até fechar.
  const [destacados, setDestacados] = useState<ReadonlySet<number>>(new Set())
  const { pathname } = useLocation()
  const caixa = useRef<HTMLDivElement>(null)
  const [porEmail, setPorEmail] = useState<boolean | null>(null)

  const conferir = useCallback(() => {
    meusAvisos().then(setAvisos, () => {}) // o sininho é um extra: sem rede, fica como está
  }, [])

  useEffect(() => {
    conferir()
  }, [conferir, pathname])

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') conferir()
    }, CONFERIR_A_CADA_MS)
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') conferir()
    }
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [conferir])

  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false)
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  const novos = avisos ? naoLidos(avisos) : 0

  const alternar = () => {
    if (aberto) {
      setAberto(false)
      return
    }
    setAberto(true)
    if (porEmail === null) lerAvisosPorEmail().then(setPorEmail, () => {})
    if (!avisos || novos === 0) {
      setDestacados(new Set())
      return
    }
    setDestacados(new Set(avisos.filter((a) => !a.lido).map((a) => chave(a))))
    setAvisos(avisos.map((a) => ({ ...a, lido: true })))
    marcarAvisosLidos().catch(() => conferir())
  }

  return (
    <div className="sininho" ref={caixa}>
      <button
        type="button"
        className="sininho-botao"
        aria-expanded={aberto}
        aria-controls="sininho-lista"
        aria-label={novos > 0 ? `Avisos: ${novos} ${novos === 1 ? 'novo' : 'novos'}` : 'Avisos'}
        onClick={alternar}
      >
        <IconeDoSino />
        {novos > 0 && (
          <span className="sininho-numero" aria-hidden="true">
            {novos > 9 ? '9+' : novos}
          </span>
        )}
      </button>
      {aberto && (
        <section id="sininho-lista" className="sininho-caixa" aria-label="Avisos">
          <h2>Avisos</h2>
          {!avisos || avisos.length === 0 ? (
            <p className="sininho-vazio">Nenhum aviso ainda. Quando o professor escrever para você ou para a sua turma, aparece aqui.</p>
          ) : (
            <ul>
              {avisos.map((a) => (
                <li key={chave(a)} className={destacados.has(chave(a)) ? 'sininho-item sininho-novo' : 'sininho-item'}>
                  <p className="sininho-titulo">
                    {a.tipo !== 'resposta' && <span aria-hidden="true">★ </span>}
                    {tituloDoAviso(a)}
                    {destacados.has(chave(a)) && <span className="sininho-tag">novo</span>}
                  </p>
                  {a.tipo === 'resposta' && a.contexto && <p className="sininho-contexto">Você escreveu: {a.contexto}</p>}
                  <p className="sininho-texto">{a.texto}</p>
                  <p className="sininho-quando">{quando(a.criadoEm)}</p>
                </li>
              ))}
            </ul>
          )}
          <p className="sininho-rodape">Para responder, mande um recado na COPED da escola.</p>
          {porEmail !== null && (
            <label className="sininho-email">
              <input
                type="checkbox"
                checked={porEmail}
                onChange={(e) => {
                  const ligado = e.target.checked
                  setPorEmail(ligado)
                  mudarAvisosPorEmail(ligado).catch(() => setPorEmail(!ligado))
                }}
              />
              <span>
                Receber resumo por e-mail
                <small>Se você não ler aqui em 1 hora, chega no máximo 1 e-mail por dia, só dizendo quantos avisos novos há.</small>
              </span>
            </label>
          )}
        </section>
      )}
    </div>
  )
}

// Recado e resposta vêm de tabelas diferentes: a chave junta o tipo.
function chave(a: AvisoDoSininho): number {
  return a.tipo === 'resposta' ? -a.id : a.id
}
