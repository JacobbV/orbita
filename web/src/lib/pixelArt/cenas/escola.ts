// Camada de luz da Escola virtual (visão de cima, 3/4): feixes quentes saindo pelas portas das salas
// acesas, tom quente dentro delas, sombra índigo nas salas fechadas e sombra de contato sob os móveis.
// Desenhada por cima do mapa já pintado (arte/escola.ts); não mexe em colisão nem em movimento.
import { montarGrade, portaDa, salasDo, TILE, type Andar } from '../../../arte/escola'
import type { Contexto } from '../canvas'

/** Feixe de luz que sai da porta e se abre em leque; `para` é a direção do corredor. */
function feixe(ctx: Contexto, x: number, y: number, para: 'cima' | 'baixo', cor = '255,212,121') {
  const comprimento = 40
  const sinal = para === 'baixo' ? 1 : -1
  for (let i = 0; i < comprimento; i += 2) {
    const abre = Math.floor(i / 4)
    ctx.fillStyle = `rgba(${cor},${0.5 * (1 - i / comprimento)})`
    const yy = y + sinal * i
    ctx.fillRect(x - abre, sinal > 0 ? yy : yy - 1, TILE + abre * 2, 2)
  }
}

export function aplicarLuzesDaEscola(ctx: Contexto, andar: Andar) {
  // sombra de contato sob os móveis ('o'), logo abaixo de cada tile de móvel
  const grade = montarGrade(andar)
  grade.forEach((linha, ty) =>
    linha.forEach((t, tx) => {
      if (t !== 'o') return
      if (grade[ty + 1]?.[tx] === 'o') return
      ctx.fillStyle = 'rgba(27,21,48,0.32)'
      ctx.fillRect(tx * TILE + 1, (ty + 1) * TILE, TILE - 2, 2)
      ctx.fillStyle = 'rgba(27,21,48,0.16)'
      ctx.fillRect(tx * TILE + 2, (ty + 1) * TILE + 2, TILE - 4, 1)
    }),
  )
  // paredes de tijolo à vista junto aos corredores, com fiada clara em cima e sombra embaixo
  grade.forEach((linha, ty) =>
    linha.forEach((t, tx) => {
      if (t !== '#') return
      const viz = [grade[ty - 1]?.[tx], grade[ty + 1]?.[tx]]
      if (!viz.includes('c') && !viz.includes('w')) return
      const x = tx * TILE
      const y = ty * TILE
      ctx.fillStyle = '#b3573a'
      ctx.fillRect(x, y, TILE, TILE)
      ctx.fillStyle = '#d0735a'
      ctx.fillRect(x, y, TILE, 2)
      ctx.fillStyle = '#8c3f2c'
      ctx.fillRect(x, y + TILE - 2, TILE, 2)
      ctx.fillRect(x, y + 7, TILE, 1)
      ctx.fillRect(x + ((tx + ty) % 2 ? 4 : 11), y + 2, 1, 5)
      ctx.fillRect(x + ((tx + ty) % 2 ? 11 : 4), y + 8, 1, 6)
    }),
  )
  for (const sala of salasDo(andar)) {
    const x = sala.x * TILE
    const y = sala.y * TILE
    const w = sala.w * TILE
    const h = sala.h * TILE
    if (!sala.ativa) {
      // fechada: sombra índigo e canto escurecido
      ctx.fillStyle = 'rgba(14,10,40,0.34)'
      ctx.fillRect(x, y, w, h)
      continue
    }
    // acesa: tom quente leve e borda de luz junto à parede da porta
    ctx.fillStyle = 'rgba(255,196,110,0.07)'
    ctx.fillRect(x, y, w, h)
    const [px, py] = portaDa(sala)
    if (sala.porta === 'sul') feixe(ctx, px * TILE - 2, py * TILE + TILE, 'baixo')
    else feixe(ctx, px * TILE - 2, py * TILE, 'cima')
    // vinheta suave nos cantos de dentro
    ctx.fillStyle = 'rgba(27,21,48,0.12)'
    ctx.fillRect(x, y, 2, h)
    ctx.fillRect(x + w - 2, y, 2, h)
  }
}
