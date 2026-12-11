import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/AuthContext'
import { BonecoDoHangar } from '../../components/BonecoDoHangar'
import { saudacao } from '../../lib/saudacao'
import { AlertaDeProva } from './AlertaDeProva'
import { Aulas } from './Aulas'
import { Entregas } from './Entregas'
import { Loja } from './Loja'
import { Pedidos } from './Pedidos'
import { Provas } from './Provas'
import { Recados } from './Recados'
import { Turmas } from './Turmas'
import { VisaoDosExercicios } from './VisaoDosExercicios'
import './Professor.css'

const ABAS = [
  { id: 'pedidos', rotulo: 'Pedidos' },
  { id: 'aulas', rotulo: 'Aulas' },
  { id: 'exercicios', rotulo: 'Exercícios' },
  { id: 'turmas', rotulo: 'Turmas' },
  { id: 'entregas', rotulo: 'Entregas' },
  { id: 'provas', rotulo: 'Provas' },
  { id: 'recados', rotulo: 'Recados' },
  { id: 'loja', rotulo: 'Loja' },
] as const

type Aba = (typeof ABAS)[number]['id']

/** Painel do professor: pedidos de acesso, liberação de aulas e turmas. */
export function Professor() {
  const { perfil } = useAuth()
  const [params] = useSearchParams()
  const aba: Aba = ABAS.find((a) => a.id === params.get('aba'))?.id ?? 'pedidos'

  return (
    <div className="painel container">
      <header className="cartao painel-topo">
        <BonecoDoHangar />
        <div>
          <p className="pixel painel-selo">Painel do professor</p>
          <h1>{saudacao(perfil?.nome, 'professor')}</h1>
          <p className="painel-intro">Aprove os pedidos de acesso, libere as aulas de cada turma, organize as disciplinas e monte as provas.</p>
        </div>
      </header>

      <AlertaDeProva />

      <nav className="painel-abas" aria-label="Seções do painel">
        {ABAS.map((a) => (
          <Link
            key={a.id}
            to={`?aba=${a.id}`}
            className={`painel-aba${a.id === aba ? ' painel-aba-atual' : ''}`}
            aria-current={a.id === aba ? 'page' : undefined}
          >
            {a.rotulo}
          </Link>
        ))}
      </nav>

      {aba === 'pedidos' && <Pedidos />}
      {aba === 'aulas' && <Aulas />}
      {aba === 'exercicios' && <VisaoDosExercicios />}
      {aba === 'turmas' && <Turmas />}
      {aba === 'entregas' && <Entregas />}
      {aba === 'provas' && <Provas />}
      {aba === 'recados' && <Recados />}
      {aba === 'loja' && <Loja />}
    </div>
  )
}
