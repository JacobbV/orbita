import { useEffect, useState, type FormEvent } from 'react'
import { mensagemDeErro } from '../../lib/erros'
import {
  liberarChefe,
  listarExerciciosDaUnidade,
  removerChefe,
  salvarChefe,
  sugestaoDeNome,
  validarNomeDoChefe,
  type ChefeDoPainel,
  type ExercicioDaUnidade,
} from '../../lib/chefes'
import type { OfertaDoPainel } from '../../lib/professor'

type Executar = (acao: () => Promise<void>, recado: string) => Promise<boolean>

/**
 * Bloco "Chefe da unidade" dentro do cartão da unidade, no painel.
 * Nome e desafio valem para todas as turmas da disciplina; ligar e desligar
 * vale só para a turma escolhida.
 */
export function ChefeDaUnidade({
  unidadeId,
  numero,
  romano,
  chefe,
  oferta,
  ocupado,
  executar,
}: {
  unidadeId: number
  numero: number
  romano: string
  chefe: ChefeDoPainel | undefined
  oferta: OfertaDoPainel
  ocupado: boolean
  executar: Executar
}) {
  const [editando, setEditando] = useState(false)
  const [removendo, setRemovendo] = useState(false)
  const idTitulo = `chefe-${unidadeId}`

  return (
    <section className="painel-chefe" aria-labelledby={idTitulo}>
      <div className="painel-chefe-topo">
        <div className="painel-chefe-textos">
          <h4 id={idTitulo} className="pixel painel-chefe-rotulo">
            Chefe da unidade {romano}
          </h4>
          {chefe ? (
            <>
              <p className="painel-chefe-nome">{chefe.nome}</p>
              <p className="painel-chefe-estado">
                {chefe.exercicioTitulo ? (
                  <span>
                    Desafio: {chefe.exercicioTitulo} (aula {romano}.{chefe.aulaNumero})
                  </span>
                ) : (
                  <span className="painel-sem-link">sem desafio escolhido</span>
                )}
                {' · '}
                <span className={chefe.liberado ? 'painel-estado-liberada' : 'painel-estado-bloqueada'}>
                  {chefe.liberado ? `Ligado para ${oferta.turma.nome}` : `Desligado para ${oferta.turma.nome}`}
                </span>
                {chefe.liberado && (
                  <>
                    {' · '}
                    <span>
                      {chefe.derrotados === 0
                        ? 'ninguém venceu ainda'
                        : `${chefe.derrotados} ${chefe.derrotados === 1 ? 'aluno venceu' : 'alunos venceram'}`}
                    </span>
                  </>
                )}
              </p>
              {!chefe.liberado && chefe.exercicioId && !chefe.aulaLiberada && (
                <p className="campo-dica">Para ligar o chefe, libere antes a aula {romano}.{chefe.aulaNumero} nesta turma.</p>
              )}
            </>
          ) : (
            <p className="campo-dica">
              Desafio final da unidade: um exercício de código. Quem acerta todos os testes derrota o chefe e ganha 100 XP
              (a confirmar até a sua reconferência). Não vale nota.
            </p>
          )}
        </div>
        <div className="painel-botoes">
          {chefe && (
            <button
              type="button"
              className={`botao${chefe.liberado ? '' : ' botao-primario'}`}
              disabled={ocupado || (!chefe.liberado && (!chefe.exercicioId || !chefe.aulaLiberada))}
              aria-label={`${chefe.liberado ? 'Desligar' : 'Ligar'} o chefe da unidade ${romano}`}
              onClick={() =>
                executar(
                  () => liberarChefe(oferta.id, chefe.id, !chefe.liberado),
                  `Chefe da unidade ${romano} ${chefe.liberado ? 'desligado' : 'ligado'} para ${oferta.turma.nome}.`,
                )
              }
            >
              {chefe.liberado ? 'Desligar chefe' : 'Ligar chefe'}
            </button>
          )}
          <button
            type="button"
            className="botao"
            disabled={ocupado}
            aria-expanded={editando}
            aria-label={`${chefe ? 'Editar' : 'Criar'} o chefe da unidade ${romano}`}
            onClick={() => setEditando((v) => !v)}
          >
            {chefe ? 'Editar chefe' : 'Criar chefe'}
          </button>
          {chefe && (
            <button
              type="button"
              className="botao"
              disabled={ocupado}
              aria-label={`Remover o chefe da unidade ${romano}`}
              onClick={() => setRemovendo(true)}
            >
              Remover chefe
            </button>
          )}
        </div>
      </div>

      {removendo && chefe && (
        <div className="painel-confirmar painel-confirmar-perigo">
          <p>
            Remover o chefe {chefe.nome} em todas as turmas? A lista de quem venceu também sai. O XP que os alunos já
            ganharam continua com eles.
          </p>
          <div className="painel-botoes">
            <button
              type="button"
              className="botao painel-botao-perigo"
              disabled={ocupado}
              onClick={async () => {
                if (await executar(() => removerChefe(unidadeId), `Chefe da unidade ${romano} removido.`)) setRemovendo(false)
              }}
            >
              Sim, remover
            </button>
            <button type="button" className="botao" disabled={ocupado} onClick={() => setRemovendo(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {editando && (
        <FormChefe
          unidadeId={unidadeId}
          romano={romano}
          chefe={chefe}
          sugestao={sugestaoDeNome(oferta.disciplina.sigla, numero)}
          ocupado={ocupado}
          executar={executar}
          aoFechar={() => setEditando(false)}
        />
      )}
    </section>
  )
}

function FormChefe({
  unidadeId,
  romano,
  chefe,
  sugestao,
  ocupado,
  executar,
  aoFechar,
}: {
  unidadeId: number
  romano: string
  chefe: ChefeDoPainel | undefined
  sugestao: string
  ocupado: boolean
  executar: Executar
  aoFechar: () => void
}) {
  const [nome, setNome] = useState(chefe?.nome ?? sugestao)
  const [exercicio, setExercicio] = useState(chefe?.exercicioId ? String(chefe.exercicioId) : '')
  const [exercicios, setExercicios] = useState<ExercicioDaUnidade[] | null>(null)
  const [erroLista, setErroLista] = useState<string | null>(null)
  const [erroNome, setErroNome] = useState<string | null>(null)
  const id = `form-chefe-${unidadeId}`
  const trocaBloqueada = Boolean(chefe?.liberado)

  useEffect(() => {
    let ativo = true
    listarExerciciosDaUnidade(unidadeId)
      .then((l) => {
        if (ativo) setExercicios(l)
      })
      .catch((e: unknown) => {
        if (ativo) setErroLista(mensagemDeErro(e))
      })
    return () => {
      ativo = false
    }
  }, [unidadeId])

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const problema = validarNomeDoChefe(nome)
    setErroNome(problema)
    if (problema) return
    const ok = await executar(
      () => salvarChefe(unidadeId, nome, exercicio ? Number(exercicio) : null),
      `Chefe da unidade ${romano} salvo.`,
    )
    if (ok) aoFechar()
  }

  return (
    <form className="painel-form-aula" onSubmit={salvar} noValidate aria-label={`Chefe da unidade ${romano}`}>
      <div className={`campo${erroNome ? ' campo-com-erro' : ''}`}>
        <label htmlFor={`${id}-nome`}>Nome do chefe</label>
        <input
          id={`${id}-nome`}
          value={nome}
          maxLength={40}
          onChange={(e) => setNome(e.target.value)}
          aria-invalid={erroNome ? true : undefined}
          aria-describedby={erroNome ? `${id}-nome-erro` : undefined}
        />
        {erroNome && (
          <p id={`${id}-nome-erro`} className="campo-erro">
            {erroNome}
          </p>
        )}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-exercicio`}>Exercício do desafio</label>
        <select
          id={`${id}-exercicio`}
          value={exercicio}
          disabled={!exercicios || trocaBloqueada}
          onChange={(e) => setExercicio(e.target.value)}
          aria-describedby={`${id}-exercicio-dica`}
        >
          <option value="">Escolher depois</option>
          {exercicios?.map((ex) => (
            <option key={ex.id} value={ex.id}>
              Aula {romano}.{ex.aulaNumero}: {ex.titulo}
            </option>
          ))}
        </select>
        <p id={`${id}-exercicio-dica`} className="campo-dica">
          {trocaBloqueada
            ? 'Para trocar o desafio, desligue o chefe em todas as turmas.'
            : exercicios && exercicios.length === 0
              ? 'Esta unidade ainda não tem exercícios. Crie um em Exercícios, na aula que quiser.'
              : 'Use um exercício maior, de projeto. Ele aparece para o aluno como a luta contra o chefe.'}
        </p>
        {erroLista && <p className="campo-erro">{erroLista}</p>}
      </div>
      <div className="painel-botoes">
        <button type="submit" className="botao botao-primario" disabled={ocupado}>
          Salvar chefe
        </button>
        <button type="button" className="botao" disabled={ocupado} onClick={aoFechar}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
