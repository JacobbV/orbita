import { useEffect, useRef, useState } from 'react'
import {
  MAX_CARACTERES,
  apagarMensagem,
  denunciarMensagem,
  enviarMensagem,
  ligarChat,
  silenciarNoChat,
  type MensagemDoChat,
} from '../lib/chat-escola'
import { mensagemDeErro } from '../lib/erros'
import './ChatDaEscola.css'

interface Props {
  mensagens: MensagemDoChat[]
  ligado: boolean
  /** Até quando o professor me silenciou (ISO), ou null. */
  silenciadoAte: string | null
  silenciados: Set<string>
  professor: boolean
  ninja: boolean
  /** Contas de professor: as mensagens delas ganham o selo. */
  professores?: ReadonlySet<string>
  aoSilenciarParaMim: (autorId: string) => void
  aoMudarLigado: (ligado: boolean) => void
  aoApagar: (id: number) => void
  aoFechar: () => void
}

const SEM_PROFESSORES: ReadonlySet<string> = new Set()

function hora(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

/** Chat geral da escola: todas as turmas, só apelidos, com denúncia e moderação do professor. */
export function ChatDaEscola({ mensagens, ligado, silenciadoAte, silenciados, professor, ninja, professores = SEM_PROFESSORES, aoSilenciarParaMim, aoMudarLigado, aoApagar, aoFechar }: Props) {
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const lista = useRef<HTMLOListElement>(null)
  const visiveis = mensagens.filter((m) => !silenciados.has(m.autorId))
  // O banco só devolve a data quando o silêncio ainda vale.
  const silenciado = silenciadoAte !== null
  const podeEscrever = !ninja && !silenciado && (ligado || professor)

  // Sempre mostra a mensagem mais nova.
  useEffect(() => {
    const el = lista.current
    if (el) el.scrollTop = el.scrollHeight
  }, [visiveis.length])

  const enviar = (ev: React.FormEvent) => {
    ev.preventDefault()
    const limpo = texto.trim()
    if (!limpo || enviando) return
    setEnviando(true)
    setAviso(null)
    enviarMensagem(limpo).then(
      () => setTexto(''),
      (e) => setAviso(mensagemDeErro(e)),
    ).finally(() => setEnviando(false))
  }
  const agir = (acao: Promise<void>, ok: string, depois?: () => void) => {
    acao.then(
      () => {
        setAviso(ok)
        depois?.()
      },
      (e) => setAviso(mensagemDeErro(e)),
    )
  }

  return (
    <section className="escola-painel cartao escola-chat" aria-label="Chat da escola">
      <div className="escola-chat-topo">
        <h2>Chat da escola</h2>
        {professor && !ninja && (
          <button type="button" className="escola-botao" aria-pressed={ligado} onClick={() => agir(ligarChat(!ligado), ligado ? 'Chat desligado para os alunos.' : 'Chat ligado.', () => aoMudarLigado(!ligado))}>
            {ligado ? 'Desligar chat' : 'Ligar chat'}
          </button>
        )}
        <button type="button" className="escola-botao" onClick={aoFechar} aria-label="Fechar o chat">
          Fechar
        </button>
      </div>
      <p className="escola-chat-regras">
        Todas as turmas, só apelidos. Não mande telefone, e-mail, links ou @ de redes sociais. Seja gentil: toda mensagem pode ser denunciada.
      </p>
      {!ligado && <p className="escola-chat-aviso" role="status">O chat está desligado pelo professor agora.</p>}
      {silenciado && <p className="escola-chat-aviso" role="status">O professor tirou seu chat por um tempo.</p>}
      <ol className="escola-chat-lista" ref={lista} aria-live="polite">
        {visiveis.length === 0 && <li className="escola-chat-vazio">Ninguém falou ainda. Diga oi!</li>}
        {visiveis.map((m) => {
          const doProfessor = professores.has(m.autorId)
          return (
          <li key={m.id} className={[m.minha ? 'minha' : '', doProfessor ? 'do-professor' : ''].filter(Boolean).join(' ') || undefined}>
            <p>
              {doProfessor && <span className="escola-chat-selo" aria-hidden="true">★ </span>}
              <strong>{m.apelido}</strong>
              {doProfessor && <span className="escola-chat-etiqueta"> Professor</span>}
              {m.nome && <span className="escola-chat-nome"> ({m.nome})</span>}
              <span className="escola-chat-hora"> {hora(m.criadaEm)}</span>
              {professor && m.denuncias ? <span className="escola-chat-denuncias"> · {m.denuncias} denúncia{m.denuncias > 1 ? 's' : ''}</span> : null}
            </p>
            <p className="escola-chat-texto">{m.texto}</p>
            {!m.minha && !doProfessor && (
              <div className="escola-chat-acoes">
                {!professor && (
                  <>
                    <button type="button" onClick={() => aoSilenciarParaMim(m.autorId)}>
                      Silenciar
                    </button>
                    <button type="button" onClick={() => agir(denunciarMensagem(m.id), 'Denúncia enviada. Obrigado por cuidar da escola.')}>
                      Denunciar
                    </button>
                  </>
                )}
                {professor && !ninja && (
                  <>
                    <button type="button" onClick={() => agir(apagarMensagem(m.id), 'Mensagem apagada.', () => aoApagar(m.id))}>
                      Apagar
                    </button>
                    <button type="button" onClick={() => agir(silenciarNoChat(m.autorId, 30), `${m.apelido} ficou 30 minutos sem chat.`)}>
                      Silenciar 30 min
                    </button>
                    <button type="button" onClick={() => agir(silenciarNoChat(m.autorId, 1440), `${m.apelido} ficou 1 dia sem chat.`)}>
                      1 dia
                    </button>
                  </>
                )}
              </div>
            )}
          </li>
          )
        })}
      </ol>
      {silenciados.size > 0 && !professor && (
        <p className="escola-chat-regras">
          Você silenciou {silenciados.size} {silenciados.size > 1 ? 'pessoas' : 'pessoa'}.{' '}
          <button type="button" className="escola-chat-link" onClick={() => [...silenciados].forEach(aoSilenciarParaMim)}>
            Ouvir todos de novo
          </button>
        </p>
      )}
      {aviso && <p className="escola-chat-aviso" role="status">{aviso}</p>}
      {ninja ? (
        <p className="escola-chat-regras">No Modo Ninja o chat é só para ler. Para falar como professor, saia do Modo Ninja e entre na Escola pelo menu.</p>
      ) : (
        <form className="escola-chat-form" onSubmit={enviar}>
          <label className="sr-only" htmlFor="escola-chat-texto">Mensagem</label>
          <input
            id="escola-chat-texto"
            value={texto}
            maxLength={MAX_CARACTERES}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder={podeEscrever ? 'Escreva para a escola…' : 'Chat fechado para você agora'}
            disabled={!podeEscrever}
            autoComplete="off"
          />
          <button type="submit" className="botao botao-primario" disabled={!podeEscrever || enviando || !texto.trim()}>
            Enviar
          </button>
        </form>
      )}
    </section>
  )
}
