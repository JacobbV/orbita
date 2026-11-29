import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Aviso } from '../components/Aviso'
import { Avatar } from '../components/Avatar'
import type { Escolhas } from '../arte/avatar'
import { carregarAvatar, carregarAvatarNinja } from '../lib/avatar'
import { CacaBugs } from '../components/jogos/CacaBugs'
import { CacaPalavras } from '../components/jogos/CacaPalavras'
import { Futebol } from '../components/jogos/Futebol'
import { Impostor } from '../components/jogos/Impostor'
import { Xadrez } from '../components/jogos/Xadrez'
import { XadrezAoVivo } from '../components/jogos/XadrezAoVivo'
import { FutebolAoVivo } from '../components/jogos/FutebolAoVivo'
import { Forca } from '../components/jogos/Forca'
import { Memoria } from '../components/jogos/Memoria'
import { meusPedidos } from '../lib/api'
import { mensagemDeErro } from '../lib/erros'
import {
  carregarMinhasPontuacoes,
  carregarRankingDoJogo,
  JOGOS,
  NIVEIS,
  NOME_DO_NIVEL,
  nomeDoJogo,
  salvarPontuacao,
  separarVoceNoJogo,
  type JogoId,
  type LinhaDoRankingDoJogo,
  type NivelDoJogo,
  type Pontuacao,
  type ResultadoSalvo,
} from '../lib/jogos'
import { turmasAprovadas } from '../lib/ranking'
import { useModoNinja } from '../ninja/ModoNinja'
import './Jogos.css'

interface Partida {
  jogo: JogoId
  nivel: NivelDoJogo
  /** Muda a cada nova partida, para o jogo recomeçar do zero. */
  numero: number
}

interface Fim {
  jogo: JogoId
  nivel: NivelDoJogo
  pontos: number
  resumo: string
  salvo: ResultadoSalvo | null
  erro: string | null
}

/**
 * Jogos rápidos da escola virtual. Valem só pela diversão: não dão XP nem nota.
 * Só o aluno guarda a melhor pontuação (o professor e o Modo Ninja jogam sem salvar).
 */
export function Jogos() {
  const { perfil } = useAuth()
  const ninja = useModoNinja().ativo
  const guarda = perfil?.papel === 'aluno' && !ninja
  const [partida, setPartida] = useState<Partida | null>(null)
  const [fim, setFim] = useState<Fim | null>(null)
  const [aoVivo, setAoVivo] = useState<'xadrez' | 'futebol' | null>(null)
  const [melhores, setMelhores] = useState<Pontuacao[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [avatar, setAvatar] = useState<Escolhas | null>(null)
  const perfilId = perfil?.id

  useEffect(() => {
    if (!perfilId) return
    let ativo = true
    const papel = perfil?.papel === 'professor' ? 'professor' : 'aluno'
    ;(ninja ? carregarAvatarNinja(perfilId) : carregarAvatar(perfilId, papel)).then(
      (a) => ativo && setAvatar(a),
      () => {},
    )
    return () => {
      ativo = false
    }
  }, [perfilId, perfil?.papel, ninja])

  const recarregar = useCallback(() => {
    if (!guarda) return
    carregarMinhasPontuacoes().then(setMelhores, (e: unknown) => setErro(mensagemDeErro(e)))
  }, [guarda])

  useEffect(recarregar, [recarregar])

  const terminar = useCallback(
    async (p: Partida, pontos: number, resumo: string) => {
      const base: Fim = { jogo: p.jogo, nivel: p.nivel, pontos, resumo, salvo: null, erro: null }
      setPartida(null)
      setFim(base)
      if (!guarda || pontos <= 0) return
      try {
        const salvo = await salvarPontuacao(p.jogo, p.nivel, pontos)
        setFim({ ...base, salvo })
        recarregar()
      } catch (e) {
        setFim({ ...base, erro: mensagemDeErro(e) })
      }
    },
    [guarda, recarregar],
  )

  function iniciar(jogo: JogoId, nivel: NivelDoJogo) {
    setFim(null)
    setPartida((p) => ({ jogo, nivel, numero: (p?.numero ?? 0) + 1 }))
  }

  const melhorDe = (jogo: JogoId, nivel: NivelDoJogo) => melhores.find((m) => m.jogo === jogo && m.nivel === nivel)?.pontos

  return (
    <div className="jogos container">
      <header className="cartao jogos-topo">
        <div>
          <p className="pixel jogos-selo">Pátio de jogos</p>
          <h1>Jogos da escola</h1>
          <p className="jogos-intro">Jogue para se divertir. Jogo não dá XP nem nota; só guarda sua melhor pontuação.</p>
        </div>
        <Link to="/escola" className="botao">
          Voltar à escola
        </Link>
      </header>

      {erro && (
        <Aviso tipo="erro" titulo="Algo deu errado">
          {erro}
        </Aviso>
      )}

      {aoVivo && perfilId ? (
        <section className="cartao jogos-palco" aria-label={aoVivo === 'xadrez' ? 'Xadrez ao vivo' : 'Futebol ao vivo'}>
          <div className="jogos-palco-topo">
            <h2>{aoVivo === 'xadrez' ? 'Xadrez ao vivo' : 'Futebol ao vivo'}</h2>
          </div>
          {aoVivo === 'xadrez' ? (
            <XadrezAoVivo meuId={perfilId} apelido={perfil?.apelido ?? 'Astronauta'} {...(avatar ? { escolhas: avatar } : {})} aoSair={() => setAoVivo(null)} />
          ) : (
            <FutebolAoVivo meuId={perfilId} apelido={perfil?.apelido ?? 'Astronauta'} {...(avatar ? { escolhas: avatar } : {})} aoSair={() => setAoVivo(null)} />
          )}
        </section>
      ) : partida ? (
        <section className="cartao jogos-palco" aria-label={nomeDoJogo(partida.jogo)}>
          <div className="jogos-palco-topo">
            <h2>
              {nomeDoJogo(partida.jogo)} <span className="jogos-nivel">{NOME_DO_NIVEL[partida.nivel]}</span>
            </h2>
            <button type="button" className="botao" onClick={() => setPartida(null)}>
              Desistir
            </button>
          </div>
          <Jogo key={partida.numero} partida={partida} escolhas={avatar} apelido={perfil?.apelido ?? 'Você'} aoTerminar={(pontos, resumo) => terminar(partida, pontos, resumo)} />
        </section>
      ) : (
        <>
          {fim && <Resultado fim={fim} guarda={guarda} aoJogarDeNovo={() => iniciar(fim.jogo, fim.nivel)} aoFechar={() => setFim(null)} />}
          <div className="jogos-lista">
            {(['xadrez', 'futebol'] as const).map((id) => (
              <section key={id} className="cartao jogos-jogo" aria-label={id === 'xadrez' ? 'Xadrez ao vivo' : 'Futebol ao vivo'}>
                <h2>{id === 'xadrez' ? 'Xadrez ao vivo' : 'Futebol ao vivo'}</h2>
                <p>{id === 'xadrez' ? 'Jogue xadrez contra um colega de verdade, na hora. Não vale pontos.' : 'Futebol 3 contra 3 com um colega de verdade: cada um comanda um jogador. Não vale pontos.'}</p>
                <button type="button" className="botao botao-primario" disabled={ninja || !perfilId} onClick={() => setAoVivo(id)}>
                  {ninja ? 'Indisponível no Modo Ninja' : 'Entrar no saguão'}
                </button>
              </section>
            ))}
            {JOGOS.map((j) => (
              <section key={j.id} className="cartao jogos-jogo" aria-label={j.nome}>
                <h2>{j.nome}</h2>
                <p>{j.descricao}</p>
                <div className="jogos-niveis">
                  {NIVEIS.map((n) => (
                    <button key={n} type="button" className="botao jogos-nivel-botao" onClick={() => iniciar(j.id, n)}>
                      <strong>{NOME_DO_NIVEL[n]}</strong>
                      <span>{j.niveis[n]}</span>
                      {melhorDe(j.id, n) !== undefined && <span className="jogos-melhor">Melhor: {melhorDe(j.id, n)}</span>}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
          {guarda && <RankingDosJogos />}
        </>
      )}
    </div>
  )
}

function Jogo({ partida, aoTerminar, escolhas, apelido }: { partida: Partida; aoTerminar: (pontos: number, resumo: string) => void; escolhas: Escolhas | null; apelido: string }) {
  if (partida.jogo === 'caca-bugs') return <CacaBugs nivel={partida.nivel} aoTerminar={aoTerminar} {...(escolhas ? { escolhas } : {})} />
  if (partida.jogo === 'futebol') return <Futebol nivel={partida.nivel} aoTerminar={aoTerminar} {...(escolhas ? { escolhas } : {})} />
  if (partida.jogo === 'impostor') return <Impostor nivel={partida.nivel} aoTerminar={aoTerminar} {...(escolhas ? { escolhas } : {})} />
  if (partida.jogo === 'xadrez') return <Xadrez nivel={partida.nivel} aoTerminar={aoTerminar} apelido={apelido} />
  if (partida.jogo === 'memoria') return <Memoria nivel={partida.nivel} aoTerminar={aoTerminar} />
  if (partida.jogo === 'forca') return <Forca nivel={partida.nivel} aoTerminar={aoTerminar} />
  return <CacaPalavras nivel={partida.nivel} aoTerminar={aoTerminar} />
}

function Resultado({ fim, guarda, aoJogarDeNovo, aoFechar }: { fim: Fim; guarda: boolean; aoJogarDeNovo: () => void; aoFechar: () => void }) {
  return (
    <section className="cartao jogos-resultado" aria-label="Resultado da partida" aria-live="polite">
      <h2>
        {nomeDoJogo(fim.jogo)} · {NOME_DO_NIVEL[fim.nivel]}
      </h2>
      <p className="jogos-pontos pixel">{fim.pontos} pontos</p>
      <p>{fim.resumo}</p>
      {fim.salvo?.recorde && <p className="jogos-recorde">Novo recorde pessoal!</p>}
      {fim.salvo && !fim.salvo.recorde && <p>Sua melhor pontuação neste nível é {fim.salvo.melhor}.</p>}
      {fim.erro && (
        <Aviso tipo="erro" titulo="Não foi possível salvar a pontuação">
          {fim.erro}
        </Aviso>
      )}
      {!guarda && <p className="jogos-nota">Nesta conta a pontuação não é guardada.</p>}
      <div className="jogos-acoes">
        <button type="button" className="botao botao-primario" onClick={aoJogarDeNovo}>
          Jogar de novo
        </button>
        <button type="button" className="botao" onClick={aoFechar}>
          Escolher outro jogo
        </button>
      </div>
    </section>
  )
}

function RankingDosJogos() {
  const [turmas, setTurmas] = useState<Array<{ id: number; nome: string }> | null>(null)
  const [turmaId, setTurmaId] = useState<number | null>(null)
  const [jogo, setJogo] = useState<JogoId>('memoria')
  const [nivel, setNivel] = useState<NivelDoJogo>('facil')
  const [carregado, setCarregado] = useState<{ chave: string; linhas: LinhaDoRankingDoJogo[] } | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    meusPedidos().then(
      (p) => {
        if (!ativo) return
        const lista = turmasAprovadas(p)
        setTurmas(lista)
        setTurmaId(lista[0]?.id ?? null)
      },
      (e: unknown) => ativo && setErro(mensagemDeErro(e)),
    )
    return () => {
      ativo = false
    }
  }, [])

  useEffect(() => {
    if (turmaId === null) return
    let ativo = true
    carregarRankingDoJogo(turmaId, jogo, nivel).then(
      (l) => ativo && setCarregado({ chave: `${turmaId}|${jogo}|${nivel}`, linhas: l }),
      (e: unknown) => ativo && setErro(mensagemDeErro(e)),
    )
    return () => {
      ativo = false
    }
  }, [turmaId, jogo, nivel])

  if (!turmas || turmaId === null) return erro ? <Aviso tipo="erro">{erro}</Aviso> : null
  const linhas = carregado?.chave === `${turmaId}|${jogo}|${nivel}` ? carregado.linhas : null
  const { top, voce } = separarVoceNoJogo(linhas ?? [])
  return (
    <section className="cartao jogos-ranking" aria-label="Ranking dos jogos">
      <h2>Ranking dos jogos</h2>
      <p className="jogos-nota">
        Só aparece quem entrou no <Link to="/ranking">ranking da turma</Link>, e só pelo apelido.
      </p>
      <div className="jogos-filtros">
        {turmas.length > 1 && (
          <label>
            Turma
            <select value={turmaId} onChange={(e) => setTurmaId(Number(e.target.value))}>
              {turmas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Jogo
          <select value={jogo} onChange={(e) => setJogo(e.target.value as JogoId)}>
            {JOGOS.map((j) => (
              <option key={j.id} value={j.id}>
                {j.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Nível
          <select value={nivel} onChange={(e) => setNivel(e.target.value as NivelDoJogo)}>
            {NIVEIS.map((n) => (
              <option key={n} value={n}>
                {NOME_DO_NIVEL[n]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {linhas === null ? (
        <p className="jogos-nota">Carregando o ranking…</p>
      ) : top.length === 0 ? (
        <p className="jogos-nota">Ninguém do ranking jogou este nível ainda.</p>
      ) : (
        <ol className="jogos-ranking-lista" aria-label={`Ranking ${nomeDoJogo(jogo)} ${NOME_DO_NIVEL[nivel]}`}>
          {[...top, ...(voce ? [voce] : [])].map((l) => (
            <li key={l.posicao + l.apelido} value={l.posicao} className={l.ehVoce ? 'jogos-voce' : ''}>
              <span className="pixel">{l.posicao}º</span>
              <Avatar escolhas={l.escolhas} tamanho={36} rotulo="" />
              <strong>
                {l.apelido}
                {l.ehVoce && ' (você)'}
              </strong>
              <span>{l.pontos} pontos</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
