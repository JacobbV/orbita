import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { TOPICO_DO_PROFESSOR } from '../lib/professor-ao-vivo'
import { supabase } from '../lib/supabase'

/**
 * Nome do professor enquanto ele está na escola virtual, ou null.
 * Ouve a Presença do canal "professor" (só o professor escreve nele, e só
 * quando está com o boneco na escola).
 */
function useProfessorNaEscola(): string | null {
  const [nome, setNome] = useState<string | null>(null)
  useEffect(() => {
    let parar = () => {}
    try {
      const cliente = supabase()
      const canal = cliente.channel(TOPICO_DO_PROFESSOR, { config: { private: true, broadcast: { self: false } } })
      canal.on('presence', { event: 'sync' }, () => {
        let achou: string | null = null
        for (const lista of Object.values(canal.presenceState())) {
          const ultimo = lista[lista.length - 1] as { apelido?: unknown } | undefined
          if (ultimo && typeof ultimo.apelido === 'string' && ultimo.apelido) achou = ultimo.apelido.slice(0, 40)
        }
        setNome(achou)
      })
      canal.subscribe()
      parar = () => void cliente.removeChannel(canal)
    } catch {
      // sem Realtime: o aviso só não aparece
    }
    return () => parar()
  }, [])
  return nome
}

/** Aviso da ponte: "o professor está na escola agora", com atalho para a escola. */
export function AvisoProfessorNaEscola() {
  const nome = useProfessorNaEscola()
  if (!nome) return null
  return (
    <p className="cartao aviso-professor-na-escola" role="status">
      <span aria-hidden="true">★</span> {nome} está na escola agora.{' '}
      <Link to="/escola">Ir para a escola</Link>
    </p>
  )
}
