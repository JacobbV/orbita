import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { DisciplinaDaPonte } from '../lib/ponte'
import { mensagemDeErro } from '../lib/erros'
import { carregarColegas, type Colega } from '../lib/sala-da-turma'
import { Avatar } from './Avatar'
import { ProfessorDaNave } from './ProfessorDaNave'
import './SalaDaTurma.css'

/** Sala da turma: os colegas de cada disciplina, em pé no piso da escola. Só apelido e patente. */
export function SalaDaTurma({ disciplinas }: { disciplinas: DisciplinaDaPonte[] }) {
  const [escolhida, setEscolhida] = useState<number | null>(null)
  const ofertaId = escolhida ?? disciplinas[0]?.oferta.id ?? null
  const oferta = disciplinas.find((d) => d.oferta.id === ofertaId)?.oferta ?? null
  const [lista, setLista] = useState<{ ofertaId: number; colegas: Colega[] } | null>(null)
  const [erro, setErro] = useState<{ ofertaId: number; texto: string } | null>(null)

  useEffect(() => {
    if (ofertaId === null) return
    let ativo = true
    carregarColegas(ofertaId).then(
      (colegas) => ativo && setLista({ ofertaId, colegas }),
      (e: unknown) => ativo && setErro({ ofertaId, texto: mensagemDeErro(e) }),
    )
    return () => {
      ativo = false
    }
  }, [ofertaId])

  if (!oferta || ofertaId === null) {
    return <p>Você ainda não está em nenhuma turma. Quando o professor aprovar o seu pedido, os colegas aparecem aqui.</p>
  }
  const colegas = lista?.ofertaId === ofertaId ? lista.colegas : null
  const falha = erro?.ofertaId === ofertaId ? erro.texto : null

  return (
    <div className="sala-turma">
      {disciplinas.length > 1 && (
        <div className="sala-turma-abas" role="group" aria-label="Disciplina da turma">
          {disciplinas.map((d) => (
            <button
              key={d.oferta.id}
              type="button"
              className="escola-botao"
              aria-pressed={d.oferta.id === ofertaId}
              onClick={() => setEscolhida(d.oferta.id)}
            >
              {d.oferta.disciplina.sigla} · {d.oferta.turma.nome}
            </button>
          ))}
        </div>
      )}
      <div className="sala-turma-quadro">
        <div className="sala-turma-parede">
          <div className="sala-turma-placa">
            <p className="pixel">Sala da turma</p>
            <h3>
              {oferta.turma.nome} · {oferta.disciplina.nome}
            </h3>
          </div>
          <ProfessorDaNave />
        </div>
        {falha ? (
          <p className="sala-turma-aviso" role="alert">
            {falha}
          </p>
        ) : !colegas ? (
          <p className="sala-turma-aviso" role="status">
            Chamando a turma…
          </p>
        ) : colegas.length === 0 ? (
          <p className="sala-turma-aviso">Ainda não há colegas aprovados nesta disciplina.</p>
        ) : (
          <ul className="sala-turma-chao" aria-label="Colegas da turma">
            {colegas.map((c) => (
              <li key={c.apelido + c.patente + (c.ehVoce ? '-eu' : '')} className={c.ehVoce ? 'sala-turma-eu' : undefined}>
                <span className="sala-turma-pe">
                  <span className="sala-turma-sombra" aria-hidden="true" />
                  <Avatar escolhas={c.escolhas} tamanho={96} rotulo="" />
                </span>
                <span className="sala-turma-nome">
                  <b>{c.apelido}{c.ehVoce ? ' (você)' : ''}</b>
                  <span>{c.patente}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="sala-turma-nota">Só apelido e patente aparecem aqui, nunca o nome.</p>
      <Link className="botao" to="/hangar">
        Ir para o Hangar
      </Link>
    </div>
  )
}
