import { useEffect, useId, useState } from 'react'
import {
  enviarApostilaDaUnidade,
  lerNomeDaApostila,
  removerApostilaDaUnidade,
  unidadesComApostila,
  validarApostila,
} from '../../lib/apostilaUnidade'
import { mensagemDeErro } from '../../lib/erros'
import { numeroRomano } from '../../lib/ponte'
import type { UnidadeDoPainel } from '../../lib/professor'
import { Aviso } from '../../components/Aviso'

/** Apostila em PDF de cada unidade: enviar, trocar e remover (no painel de Aulas). */
export function ApostilasDasUnidades({ unidades, sigla }: { unidades: UnidadeDoPainel[]; sigla: string }) {
  const idLote = useId()
  const [com, setCom] = useState<Set<number> | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [recados, setRecados] = useState<string[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const ids = unidades.map((u) => u.id).join(',')

  const [versao, setVersao] = useState(0)
  const recarregar = () => setVersao((v) => v + 1)

  useEffect(() => {
    let ativo = true
    unidadesComApostila(ids ? ids.split(',').map(Number) : []).then(
      (conjunto) => {
        if (ativo) setCom(conjunto)
      },
      (e: unknown) => {
        if (ativo) setErro(mensagemDeErro(e))
      },
    )
    return () => {
      ativo = false
    }
  }, [ids, versao])

  async function enviar(unidade: UnidadeDoPainel, arquivo: File): Promise<string> {
    const problema = validarApostila(arquivo)
    if (problema) return `${arquivo.name}: ${problema}`
    try {
      await enviarApostilaDaUnidade(unidade.id, arquivo)
      return `Unidade ${numeroRomano(unidade.numero)}: apostila enviada (${arquivo.name}).`
    } catch (e) {
      return `${arquivo.name}: ${mensagemDeErro(e)}`
    }
  }

  async function aoEscolherUma(unidade: UnidadeDoPainel, arquivo: File | undefined) {
    if (!arquivo) return
    setOcupado(true)
    setErro(null)
    setRecados([await enviar(unidade, arquivo)])
    recarregar()
    setOcupado(false)
  }

  async function aoEscolherVarias(arquivos: File[]) {
    if (arquivos.length === 0) return
    setOcupado(true)
    setErro(null)
    const mensagens: string[] = []
    for (const arquivo of arquivos) {
      const nome = lerNomeDaApostila(arquivo.name)
      if (!nome) {
        mensagens.push(`${arquivo.name}: o nome precisa ser como ${sigla}_Unidade_I_Aulas.pdf.`)
        continue
      }
      if (nome.sigla !== sigla) {
        mensagens.push(`${arquivo.name}: é de outra disciplina (${nome.sigla}). Troque a disciplina no topo.`)
        continue
      }
      const unidade = unidades.find((u) => u.numero === nome.unidade)
      if (!unidade) {
        mensagens.push(`${arquivo.name}: esta disciplina não tem a unidade ${numeroRomano(nome.unidade)}.`)
        continue
      }
      mensagens.push(await enviar(unidade, arquivo))
    }
    setRecados(mensagens)
    recarregar()
    setOcupado(false)
  }

  async function remover(unidade: UnidadeDoPainel) {
    setOcupado(true)
    setErro(null)
    try {
      await removerApostilaDaUnidade(unidade.id)
      setRecados([`Unidade ${numeroRomano(unidade.numero)}: apostila removida.`])
    } catch (e) {
      setErro(mensagemDeErro(e))
    }
    recarregar()
    setOcupado(false)
  }

  if (unidades.length === 0) return null

  return (
    <section className="cartao painel-apostilas" aria-labelledby={`${idLote}-titulo`}>
      <h3 id={`${idLote}-titulo`}>Apostilas das unidades (PDF)</h3>
      <p className="campo-dica">
        Um PDF por unidade. O aluno lê na tela da aula, sem baixar, quando há aula liberada na unidade.
      </p>
      <div className="campo">
        <label htmlFor={idLote}>Enviar vários de uma vez (nome como {sigla}_Unidade_I_Aulas.pdf)</label>
        <input
          id={idLote}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="painel-arquivo"
          disabled={ocupado}
          onChange={(e) => {
            const arquivos = Array.from(e.target.files ?? [])
            e.target.value = ''
            void aoEscolherVarias(arquivos)
          }}
        />
      </div>
      <ul className="painel-apostilas-lista" role="list">
        {unidades.map((u) => {
          const romano = numeroRomano(u.numero)
          const tem = com?.has(u.id) ?? false
          return (
            <li key={u.id} className="painel-apostila-linha">
              <span>
                Unidade {romano}: {com === null ? 'conferindo…' : tem ? 'com apostila' : 'sem apostila'}
              </span>
              <label className="painel-apostila-arquivo">
                <span className="sr-only">{tem ? 'Trocar PDF' : 'Enviar PDF'} da unidade {romano}</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="painel-arquivo"
                  disabled={ocupado}
                  onChange={(e) => {
                    const arquivo = e.target.files?.[0]
                    e.target.value = ''
                    void aoEscolherUma(u, arquivo)
                  }}
                />
              </label>
              {tem && (
                <button type="button" className="botao botao-compacto" disabled={ocupado} onClick={() => void remover(u)}>
                  Remover<span className="sr-only"> apostila da unidade {romano}</span>
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {recados.length > 0 && (
        <Aviso tipo="sucesso">
          {recados.map((r) => (
            <span key={r} style={{ display: 'block' }}>{r}</span>
          ))}
        </Aviso>
      )}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
    </section>
  )
}
