import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Aviso } from '../../components/Aviso'
import { Carregando } from '../../components/Carregando'
import { mensagemDeErro } from '../../lib/erros'
import { MAX_RECADO_DO_PROFESSOR, destinosDosRecados, mandarRecadoDoProfessor, problemaNoRecadoDoProfessor, recadosEnviados, type Destino, type Enviado } from '../../lib/avisos'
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
    <>
      <EscreverAosAlunos />
      <section className="painel-secao" aria-labelledby="recados-titulo">
        <h2 id="recados-titulo">Recados dos alunos</h2>
        <p className="painel-intro">Os alunos escrevem na COPED da escola virtual. Só você e o aluno leem cada recado. {pendentes} sem resposta.</p>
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
    </>
  )
}

/** "Nome (Apelido)": dentro da turma escolhida, o nome da turma sobra. */
function comApelido(d: Destino): string {
  const apelido = d.detalhe.includes(' · ') ? d.detalhe.split(' · ')[0] : ''
  return apelido ? `${d.rotulo} (${apelido})` : d.rotulo
}

/** O professor começa o recado: escolhe a turma e depois todos ou um aluno dela. */
function EscreverAosAlunos() {
  const [destinos, setDestinos] = useState<Destino[] | null>(null)
  const [enviados, setEnviados] = useState<Enviado[] | null>(null)
  const [turma, setTurma] = useState('')
  const [destino, setDestino] = useState('')
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const carregarEnviados = useCallback(() => {
    recadosEnviados().then(setEnviados, () => setEnviados([]))
  }, [])
  useEffect(() => {
    destinosDosRecados().then(setDestinos, (e) => setAviso(mensagemDeErro(e)))
    carregarEnviados()
  }, [carregarEnviados])

  const escolhido = destinos?.find((d) => `${d.tipo}:${d.id}` === destino) ?? null

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    const problema = problemaNoRecadoDoProfessor(destino, texto)
    if (problema || !escolhido) {
      setAviso(problema ?? 'Escolha para quem vai o recado.')
      return
    }
    setEnviando(true)
    mandarRecadoDoProfessor(escolhido, texto).then(
      (quantos) => {
        setAviso(
          escolhido.tipo === 'turma'
            ? `Aviso enviado para ${quantos} ${quantos === 1 ? 'aluno' : 'alunos'} da turma ${escolhido.rotulo}.`
            : `Recado enviado para ${escolhido.rotulo}.`,
        )
        setTexto('')
        setEnviando(false)
        carregarEnviados()
      },
      (erro) => {
        setAviso(mensagemDeErro(erro))
        setEnviando(false)
      },
    )
  }

  const turmas = destinos?.filter((d) => d.tipo === 'turma') ?? []
  const daTurma = destinos?.filter((d) => d.tipo === 'aluno' && d.turmas.includes(turma)) ?? []
  const turmaEscolhida = turmas.find((d) => d.id === turma) ?? null

  const escolherTurma = (id: string) => {
    setTurma(id)
    // Já começa com "todos da turma"; o professor troca por um aluno se quiser.
    setDestino(id ? `turma:${id}` : '')
  }

  return (
    <section className="painel-secao" aria-labelledby="escrever-titulo">
      <h2 id="escrever-titulo">Escrever para os alunos</h2>
      <p className="painel-intro">O aluno vê no sininho do topo, com o seu nome. O que você manda fica registrado: não dá para editar nem apagar depois.</p>
      <form className="coped-form" onSubmit={enviar}>
        <label htmlFor="recado-turma">Turma</label>
        <select id="recado-turma" value={turma} onChange={(e) => escolherTurma(e.target.value)} disabled={!destinos}>
          <option value="">Escolha a turma</option>
          {turmas.map((d) => (
            <option key={d.id} value={d.id}>
              {d.rotulo} ({d.detalhe})
            </option>
          ))}
        </select>
        <label htmlFor="recado-destino">Para quem</label>
        <select id="recado-destino" value={destino} onChange={(e) => setDestino(e.target.value)} disabled={!turmaEscolhida}>
          {!turmaEscolhida && <option value="">Escolha a turma primeiro</option>}
          {turmaEscolhida && (
            <>
              <option value={`turma:${turmaEscolhida.id}`}>Todos da turma ({turmaEscolhida.detalhe})</option>
              <optgroup label="Só para um aluno">
                {daTurma.map((d) => (
                  <option key={d.id} value={`aluno:${d.id}`}>
                    {comApelido(d)}
                  </option>
                ))}
              </optgroup>
            </>
          )}
        </select>
        <label htmlFor="recado-texto">Recado</label>
        <textarea id="recado-texto" rows={3} maxLength={MAX_RECADO_DO_PROFESSOR} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <p className="coped-conta">
          {texto.trim().length}/{MAX_RECADO_DO_PROFESSOR}
        </p>
        <button type="submit" className="botao botao-primario" disabled={enviando}>
          {escolhido?.tipo === 'turma' ? 'Enviar aviso para a turma' : 'Enviar recado'}
        </button>
        {aviso && <p role="status">{aviso}</p>}
      </form>
      {enviados && enviados.length > 0 && (
        <>
          <h3>Enviados</h3>
          <ul className="coped-lista-professor" aria-label="Recados enviados">
            {enviados.map((m) => (
              <li key={m.envio} className="coped-item">
                <p className="coped-meta">
                  <strong>{m.turma ? `Turma ${m.turma}` : m.alunoNome}</strong>
                  {!m.turma && m.alunoApelido && ` · ${m.alunoApelido}`} · {quando(m.criadoEm)} ·{' '}
                  {m.turma ? `${m.lidas} de ${m.total} leram` : m.lidas > 0 ? 'lido' : 'ainda não lido'}
                </p>
                <p>{m.texto}</p>
              </li>
            ))}
          </ul>
        </>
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
