import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Aviso } from '../../components/Aviso'
import { Carregando } from '../../components/Carregando'
import { mensagemDeErro } from '../../lib/erros'
import { MAX_RESPOSTA, quando, recadosDoProfessor, responderRecado, rotuloDoAssunto, type RecadoDoProfessor } from '../../lib/recados'
import '../../components/RecadosDaCoped.css'

/** Aba "Recados" do painel: recados que os alunos mandaram pela COPED da escola. */
export function Recados() {
  const [recados, setRecados] = useState<RecadoDoProfessor[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [todos, setTodos] = useState(false)

  const carregar = useCallback(() => {
    recadosDoProfessor().then(setRecados, (e) => setErro(mensagemDeErro(e)))
  }, [])
  useEffect(carregar, [carregar])

  if (erro) return <Aviso tipo="erro">{erro}</Aviso>
  if (!recados) return <Carregando />

  const pendentes = recados.filter((r) => !r.resposta).length
  const lista = todos ? recados : recados.filter((r) => !r.resposta)

  return (
    <section className="painel-secao" aria-labelledby="recados-titulo">
      <h2 id="recados-titulo">Recados dos alunos</h2>
      <p className="painel-intro">
        Os alunos escrevem na COPED da escola virtual. Só você e o aluno leem cada recado. {pendentes} sem resposta.
      </p>
      <label className="coped-filtro">
        <input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Mostrar também os respondidos
      </label>
      {lista.length === 0 ? (
        <p>{todos ? 'Nenhum recado ainda.' : 'Nenhum recado esperando resposta.'}</p>
      ) : (
        <ul className="coped-lista-professor">
          {lista.map((r) => (
            <ItemDoRecado key={r.id} recado={r} aoResponder={carregar} />
          ))}
        </ul>
      )}
    </section>
  )
}

function ItemDoRecado({ recado, aoResponder }: { recado: RecadoDoProfessor; aoResponder: () => void }) {
  const [texto, setTexto] = useState(recado.resposta ?? '')
  const [aviso, setAviso] = useState<string | null>(null)

  const responder = (e: FormEvent) => {
    e.preventDefault()
    if (!texto.trim()) {
      setAviso('Escreva a resposta.')
      return
    }
    responderRecado(recado.id, texto).then(
      () => {
        setAviso('Resposta enviada.')
        aoResponder()
      },
      (erro) => setAviso(mensagemDeErro(erro)),
    )
  }

  return (
    <li className="coped-item">
      <p className="coped-meta">
        <strong>{recado.nome}</strong>
        {recado.apelido && ` · ${recado.apelido}`}
        {recado.turmas && ` · ${recado.turmas}`} · {rotuloDoAssunto(recado.assunto)} · {quando(recado.criadoEm)}
      </p>
      <p>{recado.texto}</p>
      <form className="coped-form" onSubmit={responder}>
        <label htmlFor={`resposta-${recado.id}`}>{recado.resposta ? 'Sua resposta (pode mudar)' : 'Responder'}</label>
        <textarea id={`resposta-${recado.id}`} rows={2} maxLength={MAX_RESPOSTA} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button type="submit" className="botao">
          {recado.resposta ? 'Atualizar resposta' : 'Enviar resposta'}
        </button>
        {aviso && <p role="status">{aviso}</p>}
      </form>
    </li>
  )
}
