import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { AlunoOuNinja, RotaProtegida } from './auth/RotaProtegida'
import { PublicLayout } from './components/Layout'
import { Carregando } from './components/Carregando'
import { Starfield } from './components/Starfield'
import { Aguardando } from './pages/Aguardando'
import { Cadastro } from './pages/Cadastro'
import { Creditos } from './pages/Creditos'
import { Entrar } from './pages/Entrar'
import { Hangar } from './pages/Hangar'
import { Inicio } from './pages/Inicio'
import { Mapa } from './pages/Mapa'
import { Escola } from './pages/Escola'
import { Jogos } from './pages/Jogos'
import { Medalhas } from './pages/Medalhas'
import { PonteNinja } from './ninja/PonteNinja'
import { NaoEncontrada } from './pages/NaoEncontrada'
import { NovaSenha } from './pages/NovaSenha'
import { Ponte } from './pages/Ponte'
import { Ranking } from './pages/Ranking'
import { RankingDaTurma } from './pages/professor/RankingDaTurma'
import { Professor } from './pages/professor/Professor'
import { VerComoAluno } from './pages/professor/VerComoAluno'
import { XpDaTurma } from './pages/professor/XpDaTurma'
import { Tripulacao } from './pages/professor/Tripulacao'
import { RecuperarSenha } from './pages/RecuperarSenha'
import { Aula } from './pages/Aula'
import { Slides } from './pages/Slides'

// O laboratório (editor e Python) só baixa quando alguém abre um exercício.
const Exercicio = lazy(() => import('./pages/Exercicio').then((m) => ({ default: m.Exercicio })))
const RelatorioDaTurma = lazy(() => import('./pages/professor/Relatorio').then((m) => ({ default: m.Relatorio })))
const Prova = lazy(() => import('./pages/Prova').then((m) => ({ default: m.Prova })))
const AcompanharProva = lazy(() => import('./pages/professor/AcompanharProva').then((m) => ({ default: m.AcompanharProva })))
const EditarProva = lazy(() => import('./pages/professor/EditarProva').then((m) => ({ default: m.EditarProva })))
const ExerciciosDaAula = lazy(() => import('./pages/professor/Exercicios').then((m) => ({ default: m.Exercicios })))

export function App() {
  return (
    <>
      <Starfield />
      <Routes>
        {/* Modo jogo: tela cheia, fora da moldura do site */}
        <Route
          path="jogos"
          element={
            <RotaProtegida>
              <AlunoOuNinja>
                <Jogos />
              </AlunoOuNinja>
            </RotaProtegida>
          }
        />
        <Route element={<PublicLayout />}>
          <Route index element={<Inicio />} />
          <Route path="creditos" element={<Creditos />} />
          <Route path="cadastro" element={<Cadastro />} />
          <Route path="entrar" element={<Entrar />} />
          <Route path="recuperar-senha" element={<RecuperarSenha />} />
          <Route path="nova-senha" element={<NovaSenha />} />
          <Route
            path="aguardando"
            element={
              <RotaProtegida papel="aluno">
                <Aguardando />
              </RotaProtegida>
            }
          />
          <Route
            path="ponte"
            element={
              <RotaProtegida papel="aluno">
                <Ponte />
              </RotaProtegida>
            }
          />
          <Route
            path="mapa"
            element={
              <RotaProtegida>
                <AlunoOuNinja>
                  <Mapa />
                </AlunoOuNinja>
              </RotaProtegida>
            }
          />
          <Route
            path="escola"
            element={
              <RotaProtegida>
                <AlunoOuNinja>
                  <Escola />
                </AlunoOuNinja>
              </RotaProtegida>
            }
          />
          <Route
            path="professor"
            element={
              <RotaProtegida papel="professor">
                <Professor />
              </RotaProtegida>
            }
          />
          <Route
            path="ninja"
            element={
              <RotaProtegida papel="professor">
                <PonteNinja />
              </RotaProtegida>
            }
          />
          <Route
            path="professor/ver-como-aluno/:ofertaId"
            element={
              <RotaProtegida papel="professor">
                <VerComoAluno />
              </RotaProtegida>
            }
          />
          <Route
            path="professor/relatorio/:ofertaId"
            element={
              <RotaProtegida papel="professor">
                <Suspense fallback={<Carregando />}>
                  <RelatorioDaTurma />
                </Suspense>
              </RotaProtegida>
            }
          />
          <Route
            path="professor/xp/:ofertaId"
            element={
              <RotaProtegida papel="professor">
                <XpDaTurma />
              </RotaProtegida>
            }
          />
          <Route
            path="professor/tripulacao/:ofertaId"
            element={
              <RotaProtegida papel="professor">
                <Tripulacao />
              </RotaProtegida>
            }
          />
          <Route
            path="ranking"
            element={
              <RotaProtegida papel="aluno">
                <Ranking />
              </RotaProtegida>
            }
          />
          <Route
            path="professor/ranking/:turmaId"
            element={
              <RotaProtegida papel="professor">
                <RankingDaTurma />
              </RotaProtegida>
            }
          />
          <Route
            path="medalhas"
            element={
              <RotaProtegida>
                <Medalhas />
              </RotaProtegida>
            }
          />
          <Route
            path="professor/exercicios/:aulaId"
            element={
              <RotaProtegida papel="professor">
                <Suspense fallback={<Carregando />}>
                  <ExerciciosDaAula />
                </Suspense>
              </RotaProtegida>
            }
          />
          <Route
            path="professor/prova/nova"
            element={
              <RotaProtegida papel="professor">
                <Suspense fallback={<Carregando />}>
                  <EditarProva />
                </Suspense>
              </RotaProtegida>
            }
          />
          <Route
            path="professor/prova/:provaId/acompanhar"
            element={
              <RotaProtegida papel="professor">
                <Suspense fallback={<Carregando />}>
                  <AcompanharProva />
                </Suspense>
              </RotaProtegida>
            }
          />
          <Route
            path="professor/prova/:provaId"
            element={
              <RotaProtegida papel="professor">
                <Suspense fallback={<Carregando />}>
                  <EditarProva />
                </Suspense>
              </RotaProtegida>
            }
          />
          <Route
            path="hangar"
            element={
              <RotaProtegida>
                <Hangar />
              </RotaProtegida>
            }
          />
          <Route
            path="exercicio/:id"
            element={
              <RotaProtegida>
                <Suspense fallback={<Carregando />}>
                  <Exercicio />
                </Suspense>
              </RotaProtegida>
            }
          />
          <Route
            path="aula/:aulaId"
            element={
              <RotaProtegida>
                <Aula />
              </RotaProtegida>
            }
          />
          <Route
            path="prova/:provaId"
            element={
              <RotaProtegida>
                <Suspense fallback={<Carregando />}>
                  <Prova />
                </Suspense>
              </RotaProtegida>
            }
          />
          <Route
            path="slides/:id"
            element={
              <RotaProtegida>
                <Slides />
              </RotaProtegida>
            }
          />
          <Route path="*" element={<NaoEncontrada />} />
        </Route>
      </Routes>
    </>
  )
}
