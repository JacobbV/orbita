// Entrega a foto para a pessoa: pelo recurso de salvar da página de teste ou pelo navegador.
interface Salvar {
  save(pedido: { filename: string; data: Blob }): Promise<unknown>
}
interface ComClaude {
  claude?: { use(nome: string): Promise<unknown> }
}

const dentroDaPagina = (window as ComClaude).claude
let salvar: Salvar | null = null
// A resposta pode demorar: pede logo que a página abre
void dentroDaPagina?.use('downloads').then((s) => (salvar = s as Salvar | null), () => undefined)

/** Devolve o que aconteceu; 'mostrar' pede para a página exibir a imagem, para salvar à mão. */
export async function guardarFoto(foto: Blob, nome: string): Promise<'guardada' | 'recusada' | 'mostrar'> {
  if (salvar) {
    try {
      await salvar.save({ filename: nome, data: foto })
      return 'guardada'
    } catch (erro) {
      const codigo = (erro as { code?: string }).code
      return codigo === 'declined' || codigo === 'rate_limited' ? 'recusada' : 'mostrar'
    }
  }
  if (dentroDaPagina || window.parent !== window) return 'mostrar'
  const endereco = URL.createObjectURL(foto)
  const link = document.createElement('a')
  link.href = endereco
  link.download = nome
  link.click()
  setTimeout(() => URL.revokeObjectURL(endereco), 10_000)
  return 'guardada'
}
