// Pool leve de partículas pixeladas, sem alocar a cada quadro.
import { ret, sorteioFixo, type Contexto } from './canvas'

export interface Particula {
  vivo: boolean
  x: number
  y: number
  vx: number
  vy: number
  vida: number
  vidaMax: number
  cor: string
  tamanho: number
  gravidade: number
}

export class PoolDeParticulas {
  private readonly itens: Particula[]
  private readonly sorteio: () => number

  constructor(capacidade = 120, semente = 1) {
    this.sorteio = sorteioFixo(semente)
    this.itens = Array.from({ length: capacidade }, () => ({ vivo: false, x: 0, y: 0, vx: 0, vy: 0, vida: 0, vidaMax: 1, cor: '#fff', tamanho: 1, gravidade: 0 }))
  }

  get vivas(): number {
    return this.itens.filter((p) => p.vivo).length
  }

  /** Solta `n` partículas em leque a partir de (x, y). Se o pool encher, ignora o excesso. */
  emitir(x: number, y: number, n: number, cores: readonly string[], opcoes: { velocidade?: number; vida?: number; gravidade?: number; tamanho?: number } = {}) {
    const { velocidade = 40, vida = 0.5, gravidade = 60, tamanho = 1 } = opcoes
    let restantes = n
    for (const p of this.itens) {
      if (restantes <= 0) break
      if (p.vivo) continue
      const ang = this.sorteio() * Math.PI * 2
      const v = velocidade * (0.4 + this.sorteio() * 0.6)
      p.vivo = true
      p.x = x
      p.y = y
      p.vx = Math.cos(ang) * v
      p.vy = Math.sin(ang) * v
      p.vida = p.vidaMax = vida * (0.6 + this.sorteio() * 0.4)
      p.cor = cores[Math.floor(this.sorteio() * cores.length)] ?? '#fff'
      p.tamanho = tamanho
      p.gravidade = gravidade
      restantes--
    }
  }

  passo(dt: number) {
    for (const p of this.itens) {
      if (!p.vivo) continue
      p.vida -= dt
      if (p.vida <= 0) {
        p.vivo = false
        continue
      }
      p.vy += p.gravidade * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
  }

  desenhar(ctx: Contexto) {
    for (const p of this.itens) if (p.vivo) ret(ctx, p.x, p.y, p.tamanho, p.tamanho, p.cor)
  }
}

/** Tremor de tela sutil: deslocamento inteiro que some com o tempo. */
export function tremor(intensidade: number, t: number): { x: number; y: number } {
  if (intensidade <= 0) return { x: 0, y: 0 }
  return { x: Math.round(Math.sin(t * 90) * intensidade), y: Math.round(Math.cos(t * 70) * intensidade) }
}
