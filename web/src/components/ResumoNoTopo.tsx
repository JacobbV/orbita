import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { carregarProgresso, ouvirMudancaDeSaldo, type Progresso } from '../lib/progresso'
import { Moeda } from './Moeda'
import './ResumoNoTopo.css'

/** XP e moedinhas do aluno, sempre à vista no topo depois de entrar. */
export function ResumoNoTopo() {
  const [progresso, setProgresso] = useState<Progresso | null>(null)
  const { pathname } = useLocation()
  const [versao, setVersao] = useState(0)

  // Relê ao trocar de tela e quando algo muda o saldo (conquista, compra, troca).
  useEffect(() => ouvirMudancaDeSaldo(() => setVersao((v) => v + 1)), [])
  useEffect(() => {
    let vivo = true
    carregarProgresso().then(
      (p) => {
        if (vivo) setProgresso(p)
      },
      () => {}, // o resumo é um extra: sem rede, some em silêncio
    )
    return () => {
      vivo = false
    }
  }, [pathname, versao])

  if (!progresso) return null
  const moedas = progresso.moedas ?? 0
  return (
    <div className="topo-resumo">
      <Link to="/ponte" className="topo-resumo-item" aria-label={`${progresso.xp} XP, patente ${progresso.patente}. Abrir a Ponte`}>
        <span className="topo-resumo-numero">{progresso.xp}</span>
        <span className="topo-resumo-rotulo" aria-hidden="true">
          XP
        </span>
      </Link>
      <Link to="/hangar?aba=loja" className="topo-resumo-item topo-resumo-moedas" aria-label={`${moedas} ${moedas === 1 ? 'moeda' : 'moedas'}. Abrir a Loja`}>
        <Moeda tamanho={16} />
        <span className="topo-resumo-numero" aria-hidden="true">
          {moedas}
        </span>
      </Link>
    </div>
  )
}
