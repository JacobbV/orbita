import { useEffect, useState } from 'react'
import { Avatar } from './Avatar'
import { Medalha } from './Medalha'
import { DesenhoDoItem } from './ItemDaMochila'
import { peca, type Camada, type Escolhas, CAMADAS_OPCIONAIS } from '../arte/avatar'
import { desenhoDoItem } from '../arte/mochila'
import { carregarMedalhas, type MedalhaDoAluno } from '../lib/medalhas'
import {
  FILTROS,
  VAGAS,
  contarTrofeus,
  filtrarItens,
  medalhasDaMochila,
  type FiltroDaMochila,
  type ItemDaMochila,
} from '../lib/mochila'
import './Mochila.css'

const ROTULO_DA_RARIDADE = { rara: 'Rara', loja: 'Da loja', comum: 'Comum' } as const

/** Boneco com os nove espaços de equipamento em volta. Tocar num espaço filtra a mochila. */
export function BonecoComVagas({
  escolhas,
  rotulo,
  aoTocarNaVaga,
  aoSoltarNaVaga,
  arrastando,
  filtro,
}: {
  escolhas: Escolhas
  rotulo: string
  aoTocarNaVaga: (camada: Camada) => void
  /** Soltaram um item (pelo id) sobre o espaço. */
  aoSoltarNaVaga: (camada: Camada, itemId: string) => void
  /** Camada do item que está sendo arrastado (acende o espaço certo). */
  arrastando: Camada | null
  filtro: FiltroDaMochila
}) {
  const [sobre, setSobre] = useState<Camada | null>(null)
  const vaga = (camada: Camada, nome: string) => {
    const id = escolhas[camada]
    const p = peca(id)
    const item = p ? ({ id: p.id, camada, nome: p.nome } as ItemDaMochila) : null
    return (
      <button
        key={camada}
        type="button"
        className={`mochila-vaga${item ? ' mochila-vaga-cheia' : ''}${filtro === camada ? ' mochila-vaga-atual' : ''}${arrastando === camada ? ' mochila-vaga-alvo' : ''}${sobre === camada && arrastando === camada ? ' mochila-vaga-sobre' : ''}`}
        aria-label={item ? `${nome}: ${item.nome}` : `${nome}: vazio`}
        aria-pressed={filtro === camada}
        onClick={() => aoTocarNaVaga(camada)}
        onDragOver={(e) => {
          if (arrastando !== camada) return
          e.preventDefault()
          setSobre(camada)
        }}
        onDragLeave={() => setSobre((c) => (c === camada ? null : c))}
        onDrop={(e) => {
          e.preventDefault()
          setSobre(null)
          const id = e.dataTransfer.getData('text/plain')
          if (id) aoSoltarNaVaga(camada, id)
        }}
      >
        {item ? <DesenhoDoItem item={item} tamanho={36} /> : <span className="mochila-vaga-mais" aria-hidden="true">+</span>}
        <span className="mochila-vaga-rotulo pixel" aria-hidden="true">
          {nome}
        </span>
      </button>
    )
  }
  return (
    <div className="mochila-palco">
      <div className="mochila-coluna">{VAGAS.slice(0, 5).map((v) => vaga(v.camada, v.rotulo))}</div>
      <div className="mochila-boneco">
        <Avatar escolhas={escolhas} tamanho={144} rotulo={rotulo} comFundo />
      </div>
      <div className="mochila-coluna">{VAGAS.slice(5).map((v) => vaga(v.camada, v.rotulo))}</div>
    </div>
  )
}

/** Aba Mochila: grade com tudo o que o perfil tem e o cartão do item escolhido. */
export function Mochila({
  itens,
  escolhas,
  filtro,
  aoMudarFiltro,
  aoColocar,
  aoTirar,
  aoArrastar,
  perfilId,
  ninja,
}: {
  itens: ItemDaMochila[]
  escolhas: Escolhas
  filtro: FiltroDaMochila
  aoMudarFiltro: (f: FiltroDaMochila) => void
  aoColocar: (item: ItemDaMochila) => void
  aoTirar: (item: ItemDaMochila) => void
  /** Começou (camada) ou terminou (null) o arrastar de um item. */
  aoArrastar: (camada: Camada | null) => void
  perfilId: string
  ninja: boolean
}) {
  const [medalhas, setMedalhas] = useState<MedalhaDoAluno[]>([])
  const [aberto, setAberto] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    carregarMedalhas(perfilId)
      .then((m) => {
        if (ativo) setMedalhas(medalhasDaMochila(m, ninja))
      })
      .catch(() => {
        /* a mochila abre sem as medalhas se a conta falhar */
      })
    return () => {
      ativo = false
    }
  }, [perfilId, ninja])

  const visiveis = filtrarItens(itens, filtro).filter((i) => i.camada === 'fundo' || desenhoDoItem(i.id))
  const mostraMedalhas = filtro === 'tudo' || filtro === 'medalhas'
  const escolhido = visiveis.find((i) => i.id === aberto) ?? null
  const { tem, total } = contarTrofeus(itens)
  const naFiltroDeVaga = VAGAS.some((v) => v.camada === filtro)

  return (
    <div className="mochila">
      <p className="mochila-resumo">
        <strong>{itens.length}</strong> {itens.length === 1 ? 'peça' : 'peças'} · <strong>{medalhas.length}</strong>{' '}
        {medalhas.length === 1 ? 'medalha' : 'medalhas'} · 🏆 <strong>{tem}</strong> de {total} troféus
      </p>
      <div className="mochila-filtros" role="group" aria-label="Filtrar a mochila">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filtro === f.id}
            className={`mochila-filtro${filtro === f.id ? ' mochila-filtro-atual' : ''}`}
            onClick={() => aoMudarFiltro(f.id)}
          >
            {f.rotulo}
          </button>
        ))}
        {naFiltroDeVaga && (
          <button type="button" className="mochila-filtro mochila-filtro-atual" onClick={() => aoMudarFiltro('tudo')}>
            {VAGAS.find((v) => v.camada === filtro)?.rotulo} ✕
          </button>
        )}
      </div>

      {filtro !== 'medalhas' && (
        <section aria-labelledby="mochila-titulo-pecas" className="mochila-secao">
          {filtro === 'tudo' && (
            <h3 id="mochila-titulo-pecas" className="mochila-titulo-secao">
              Peças
            </h3>
          )}
          <ul className="mochila-grade" aria-label="Itens da mochila">
            {visiveis.map((item) => {
              const equipado = escolhas[item.camada] === item.id
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`mochila-item mochila-${item.raridade}${aberto === item.id ? ' mochila-item-aberto' : ''}`}
                    aria-pressed={aberto === item.id}
                    aria-label={`${item.nome}${equipado ? ' (no boneco)' : ''}`}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', item.id)
                      e.dataTransfer.effectAllowed = 'move'
                      aoArrastar(item.camada)
                    }}
                    onDragEnd={() => aoArrastar(null)}
                    onClick={() => setAberto(aberto === item.id ? null : item.id)}
                  >
                    <DesenhoDoItem item={item} tamanho={56} />
                    {equipado && (
                      <span className="mochila-equipado pixel" aria-hidden="true">
                        EQUIP.
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {mostraMedalhas && medalhas.length > 0 && (
        <section aria-labelledby="mochila-titulo-medalhas" className="mochila-secao">
          <h3 id="mochila-titulo-medalhas" className="mochila-titulo-secao">
            Medalhas <span className="mochila-contagem">({medalhas.length})</span>
          </h3>
          <ul className="mochila-grade mochila-grade-medalhas" aria-label="Medalhas">
            {medalhas.map((m) => (
              <li key={m.codigo}>
                <span className="mochila-item mochila-medalha" role="img" aria-label={`Medalha: ${m.nome}`} title={m.nome}>
                  <Medalha codigo={m.codigo} tamanho={36} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {visiveis.length === 0 && !(mostraMedalhas && medalhas.length > 0) && (
        <p className="mochila-vazia">
          {filtro === 'trofeus'
            ? 'Nenhum troféu ainda. Derrote o chefe de uma unidade para ganhar o primeiro!'
            : 'Nada por aqui ainda.'}
        </p>
      )}

      {escolhido && (
        <div className={`mochila-detalhe mochila-detalhe-${escolhido.raridade}`} role="region" aria-label="Item escolhido">
          <div className="mochila-detalhe-desenho">
            <DesenhoDoItem item={escolhido} tamanho={72} />
          </div>
          <div className="mochila-detalhe-texto">
            <span className={`mochila-etiqueta mochila-etiqueta-${escolhido.raridade} pixel`}>
              {ROTULO_DA_RARIDADE[escolhido.raridade]}
            </span>
            <h3>{escolhido.nome}</h3>
            <p>{escolhido.origem}.</p>
            {escolhas[escolhido.camada] === escolhido.id ? (
              CAMADAS_OPCIONAIS.includes(escolhido.camada) ? (
                <button type="button" className="botao" onClick={() => aoTirar(escolhido)}>
                  Tirar do boneco
                </button>
              ) : (
                <p className="mochila-dica">Está no boneco. Escolha outra peça para trocar.</p>
              )
            ) : (
              <button type="button" className="botao botao-primario" onClick={() => aoColocar(escolhido)}>
                Colocar no boneco
              </button>
            )}
          </div>
        </div>
      )}
      <p className="mochila-dica">
        Toque numa peça para colocar no boneco (no computador, também dá para arrastar até o espaço certo). Depois use “Salvar boneco”.
      </p>
    </div>
  )
}
