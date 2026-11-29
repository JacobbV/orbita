// Luz e sombra em pixels: sombra de contato, vinheta, halos em degraus e cones.
import { ret, type Contexto } from './canvas'

/** Sombra dura, colada sob os pés (ou sob um móvel). `y` é a linha dos pés. */
export function sombraDeContato(ctx: Contexto, x: number, y: number, largura: number, cor = 'rgba(27,21,48,0.55)') {
  const w = Math.max(2, Math.floor(largura))
  ret(ctx, x - w / 2, y - 1, w, 2, cor)
  ret(ctx, x - w / 2 + 1, y + 1, w - 2, 1, cor)
}

/** Halo em degraus (sem degradê suave): círculos concêntricos com pouca opacidade. */
export function halo(ctx: Contexto, x: number, y: number, raio: number, cor = '255,200,90', passos = 4, intensidade = 0.16) {
  for (let i = passos; i >= 1; i--) {
    const r = (raio * i) / passos
    ctx.fillStyle = `rgba(${cor},${(intensidade * (passos - i + 1)) / passos})`
    ctx.beginPath()
    ctx.arc(Math.floor(x), Math.floor(y), Math.floor(r), 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Escurece as bordas da tela em faixas (vinheta leve). */
export function vinheta(ctx: Contexto, largura: number, altura: number, cor = '11,14,31', passos = 5, forca = 0.5) {
  for (let i = 0; i < passos; i++) {
    const a = (forca * (passos - i)) / passos / passos
    ctx.fillStyle = `rgba(${cor},${a})`
    const m = i * 6
    ctx.fillRect(0, 0, largura, 6 + m)
    ctx.fillRect(0, altura - 6 - m, largura, 6 + m)
    ctx.fillRect(0, 0, 6 + m, altura)
    ctx.fillRect(largura - 6 - m, 0, 6 + m, altura)
  }
}

/** Feixe de luz que vaza por uma porta, abrindo em leque para baixo. */
export function feixeDePorta(ctx: Contexto, x: number, y: number, largura: number, comprimento: number, cor = '255,212,121') {
  for (let i = 0; i < comprimento; i += 2) {
    const abre = Math.floor(i / 4)
    ctx.fillStyle = `rgba(${cor},${0.32 * (1 - i / comprimento)})`
    ctx.fillRect(Math.floor(x - abre), Math.floor(y + i), Math.floor(largura + abre * 2), 2)
  }
}
