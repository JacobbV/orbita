import type { Oferta } from '../../lib/ao-vivo'

interface Props {
  /** Explicação do jogo, mostrada no topo. */
  nota: string
  lista: Oferta[]
  esperando: boolean
  aoCriar: () => void
  aoCancelar: () => void
  aoAceitar: (o: Oferta) => void
  aoSair: () => void
}

/** Saguão das partidas ao vivo: criar um desafio ou aceitar o de um colega. */
export function Saguao({ nota, lista, esperando, aoCriar, aoCancelar, aoAceitar, aoSair }: Props) {
  return (
    <div className="xadrez-lobby">
      <p className="jogos-nota">{nota}</p>
      {esperando ? (
        <div className="jogos-acoes">
          <p aria-live="polite">Esperando um colega aceitar o seu desafio…</p>
          <button type="button" className="botao" onClick={aoCancelar}>
            Cancelar desafio
          </button>
        </div>
      ) : (
        <div className="jogos-acoes">
          <button type="button" className="botao botao-primario" onClick={aoCriar}>
            Criar desafio
          </button>
        </div>
      )}
      <h3>Desafios abertos</h3>
      {lista.length === 0 ? (
        <p>Nenhum colega desafiando agora. Crie um desafio e espere.</p>
      ) : (
        <ul className="xadrez-desafios">
          {lista.map((o) => (
            <li key={o.id}>
              <span>{o.apelido}</span>
              <button type="button" className="botao" disabled={esperando} onClick={() => aoAceitar(o)}>
                Aceitar
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="botao" onClick={aoSair}>
        Voltar aos jogos
      </button>
    </div>
  )
}
