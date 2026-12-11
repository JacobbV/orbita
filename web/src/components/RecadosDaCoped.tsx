import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { mensagemDeErro } from '../lib/erros'
import {
  ASSUNTOS,
  MAX_ATENDIMENTO,
  MAX_RECADO,
  horarioDeAtendimento,
  marcarRespostasLidas,
  meusRecados,
  problemaNoRecado,
  quando,
  respostasNovas,
  rotuloDoAssunto,
  salvarHorarioDeAtendimento,
  enviarRecado,
  type Assunto,
  type Recado,
} from '../lib/recados'
import { ProfessorDaNave } from './ProfessorDaNave'
import './RecadosDaCoped.css'

/** COPED da escola: perfil do professor, horário de atendimento e recados. */
export function RecadosDaCoped({ professor }: { professor: boolean }) {
  const [horario, setHorario] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    horarioDeAtendimento().then(
      (h) => ativo && setHorario(h),
      () => ativo && setHorario(''),
    )
    return () => {
      ativo = false
    }
  }, [])

  return (
    <div className="coped">
      <ProfessorDaNave />
      {professor ? (
        horario !== null && <HorarioDoProfessor inicial={horario} />
      ) : (
        <>
          {horario && (
            <p className="coped-horario">
              <strong>Atendimento:</strong> {horario}
            </p>
          )}
          <RecadosDoAluno />
        </>
      )}
    </div>
  )
}

function HorarioDoProfessor({ inicial }: { inicial: string }) {
  const [texto, setTexto] = useState(inicial)
  const [aviso, setAviso] = useState<string | null>(null)

  const salvar = (e: FormEvent) => {
    e.preventDefault()
    salvarHorarioDeAtendimento(texto).then(
      () => setAviso('Horário salvo.'),
      (erro) => setAviso(mensagemDeErro(erro)),
    )
  }

  return (
    <>
      <form className="coped-form" onSubmit={salvar}>
        <label htmlFor="coped-horario">Horário de atendimento (os alunos veem aqui)</label>
        <input
          id="coped-horario"
          value={texto}
          maxLength={MAX_ATENDIMENTO}
          placeholder="Ex.: terças, das 14h às 15h"
          onChange={(e) => setTexto(e.target.value)}
        />
        <button type="submit" className="botao">
          Salvar horário
        </button>
        {aviso && <p role="status">{aviso}</p>}
      </form>
      <Link className="botao botao-primario" to="/professor?aba=recados">
        Ler os recados dos alunos
      </Link>
    </>
  )
}

function RecadosDoAluno() {
  const [recados, setRecados] = useState<Recado[] | null>(null)
  const [assunto, setAssunto] = useState<Assunto | ''>('')
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const carregar = useCallback(() => {
    meusRecados().then(
      (lista) => {
        setRecados(lista)
        if (respostasNovas(lista) > 0) marcarRespostasLidas().catch(() => {})
      },
      (erro) => setAviso(mensagemDeErro(erro)),
    )
  }, [])
  useEffect(carregar, [carregar])

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    const problema = problemaNoRecado(assunto, texto)
    if (problema) {
      setAviso(problema)
      return
    }
    setEnviando(true)
    enviarRecado(assunto as Assunto, texto).then(
      () => {
        setTexto('')
        setAssunto('')
        setAviso('Recado enviado. Só você e o professor podem ler.')
        setEnviando(false)
        carregar()
      },
      (erro) => {
        setAviso(mensagemDeErro(erro))
        setEnviando(false)
      },
    )
  }

  return (
    <>
      <form className="coped-form" onSubmit={enviar}>
        <label htmlFor="coped-assunto">Assunto</label>
        <select id="coped-assunto" value={assunto} onChange={(e) => setAssunto(e.target.value as Assunto | '')}>
          <option value="">Escolha…</option>
          {ASSUNTOS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.rotulo}
            </option>
          ))}
        </select>
        <label htmlFor="coped-texto">Recado para o professor</label>
        <textarea id="coped-texto" rows={3} maxLength={MAX_RECADO} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <p className="coped-conta">
          {texto.trim().length}/{MAX_RECADO} letras · até 5 recados por dia
        </p>
        <button type="submit" className="botao botao-primario" disabled={enviando}>
          Enviar recado
        </button>
        {aviso && <p role="status">{aviso}</p>}
      </form>
      {recados && recados.length > 0 && (
        <section className="coped-lista" aria-label="Seus recados">
          <h3>Seus recados</h3>
          <ul>
            {recados.map((r) => (
              <li key={r.id} className={r.resposta && !r.respostaLida ? 'coped-novo' : undefined}>
                <p className="coped-meta">
                  {rotuloDoAssunto(r.assunto)} · {quando(r.criadoEm)}
                </p>
                <p>{r.texto}</p>
                {r.resposta ? (
                  <p className="coped-resposta">
                    <strong>Professor{r.respostaLida ? '' : ' (nova)'}:</strong> {r.resposta}
                  </p>
                ) : (
                  <p className="coped-meta">Aguardando resposta.</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
