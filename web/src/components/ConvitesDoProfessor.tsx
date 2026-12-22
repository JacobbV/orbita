import type { Convite, JogoDoConvite, RespostaAoConvite } from '../lib/escola-ao-vivo'

const NOME_DO_JOGO: Record<JogoDoConvite, string> = { xadrez: 'xadrez', futebol: 'futebol' }

/** Aluno: o professor me chamou. Aceitar ou "Agora não", sem constrangimento. */
export function CartaoDoConvite({ convite, aoAceitar, aoRecusar }: { convite: Convite; aoAceitar: () => void; aoRecusar: () => void }) {
  const texto = convite.tipo === 'jogar' ? `te chamou para jogar ${NOME_DO_JOGO[convite.jogo]}.` : 'te chamou para ir até lá.'
  return (
    <section className="escola-convite cartao" role="alertdialog" aria-label="Convite do professor">
      <p>
        <span className="escola-convite-selo" aria-hidden="true">★ </span>
        <strong>{convite.nome}</strong> {texto}
      </p>
      <div className="escola-convite-acoes">
        <button type="button" className="botao botao-primario" onClick={aoAceitar}>
          {convite.tipo === 'jogar' ? 'Aceitar e jogar' : 'Ir até lá'}
        </button>
        <button type="button" className="botao" onClick={aoRecusar}>
          Agora não
        </button>
      </div>
    </section>
  )
}

export interface AlunoNaEscola {
  id: string
  apelido: string
  /** Nome e turmas: só o professor recebe, do banco. */
  nome?: string
  turmas?: string
  andar: string
}

interface PropsDoPainel {
  alunos: AlunoNaEscola[]
  ocupado: boolean
  /** Alunos que já têm convite meu esperando resposta. */
  esperando: ReadonlySet<string>
  respostas: RespostaAoConvite[]
  aviso: string | null
  aoOcupado: (ocupado: boolean) => void
  aoChamarParaJogar: (alunoId: string, jogo: JogoDoConvite) => void
  aoChamarAqui: (alunoId: string) => void
  aoFechar: () => void
}

/** Professor: quem está na escola agora, com os convites "Jogar comigo" e "Venha até aqui". */
export function PainelNaEscola({ alunos, ocupado, esperando, respostas, aviso, aoOcupado, aoChamarParaJogar, aoChamarAqui, aoFechar }: PropsDoPainel) {
  return (
    <section className="escola-painel cartao escola-na-escola" aria-label="Na escola agora">
      <div className="escola-chat-topo">
        <h2>Na escola agora</h2>
        <button type="button" className="escola-botao" aria-pressed={ocupado} onClick={() => aoOcupado(!ocupado)}>
          {ocupado ? 'Ocupado (ligado)' : 'Marcar ocupado'}
        </button>
        <button type="button" className="escola-botao" onClick={aoFechar} aria-label="Fechar a lista">
          Fechar
        </button>
      </div>
      <p className="escola-chat-regras">
        {ocupado
          ? 'Os alunos veem "ocupado" ao lado do seu nome. Você continua aparecendo no mapa.'
          : 'Chame um aluno para jogar ou para vir até você. O convite some em 2 minutos e o aluno pode dizer "agora não".'}
      </p>
      {aviso && (
        <p className="escola-chat-aviso" role="status">
          {aviso}
        </p>
      )}
      {respostas.length > 0 && (
        <ul className="escola-na-escola-respostas" aria-label="Respostas aos convites">
          {respostas.map((r) => (
            <li key={r.convite}>{r.aceitou ? `${r.apelido} aceitou e está a caminho.` : `${r.apelido} respondeu "agora não".`}</li>
          ))}
        </ul>
      )}
      {alunos.length === 0 ? (
        <p>Nenhum aluno na escola agora.</p>
      ) : (
        <ul className="escola-na-escola-lista">
          {alunos.map((a) => (
            <li key={a.id}>
              <p>
                <strong>{a.apelido}</strong>
                {a.nome && <span className="escola-chat-nome"> ({a.nome})</span>}
                <span className="escola-chat-hora">
                  {' '}
                  {a.turmas ? `${a.turmas} · ` : ''}
                  {a.andar === 'terreo' ? 'térreo' : 'andar de cima'}
                </span>
              </p>
              <div className="escola-chat-acoes">
                {esperando.has(a.id) ? (
                  <span className="escola-chat-hora">Convite enviado…</span>
                ) : (
                  <>
                    <button type="button" onClick={() => aoChamarParaJogar(a.id, 'xadrez')}>
                      Jogar xadrez
                    </button>
                    <button type="button" onClick={() => aoChamarParaJogar(a.id, 'futebol')}>
                      Jogar futebol
                    </button>
                    <button type="button" onClick={() => aoChamarAqui(a.id)}>
                      Venha até aqui
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
