// Aviso de que algo do jogador foi guardado no aparelho. Quem cuida da nuvem escuta aqui.
const ouvintes = new Set<() => void>()
export const aoGuardar = (f: () => void) => void ouvintes.add(f)
export const guardou = () => ouvintes.forEach((f) => f())
