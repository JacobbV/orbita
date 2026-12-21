import type { Oferta } from '../../lib/ao-vivo'

interface Props {
  /** Explicação do jogo, mostrada no topo. */
  nota: string
  lista: Oferta[]
  esperando: boolean
  /** Recado do saguão (por exemplo, quando a conexão com o colega falhou). */
  aviso?: string
  aoCriar: () => void
  aoCancelar: () => void
  aoAceitar: (o: Oferta) => void
  aoSair: () => void
}

/** Saguão das partidas ao vivo: criar um desafio ou aceitar o de um colega. */
export function Saguao({ nota, lista, esperando, aviso, aoCriar, aoCancelar, aoAceitar, aoSair }: Props) {
  return (
    <div className="xadrez-lobby">
      <p className="jogos-nota">{nota}</p>
      {aviso && (
        <p className="jogo-placar" role="status">
          {aviso}
        </p>
      )}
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
              <span>
                {o.professor && <span className="selo-professor" aria-hidden="true">★ </span>}
                {o.apelido}
                {o.professor && <span className="selo-professor-etiqueta"> Professor</span>}
              </span>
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

/** Enquanto os dois aparelhos se encontram no canal da partida. */
export function Conectando({ apelido, aoCancelar }: { apelido: string; aoCancelar: () => void }) {
  return (
    <div className="xadrez-lobby">
      <p className="jogo-placar" role="status">
        Conectando com {apelido}…
      </p>
      <div className="jogos-acoes">
        <button type="button" className="botao" onClick={aoCancelar}>
          Cancelar
        </button>
      </div>
    </div>
  )
}
