import { describe, expect, it } from 'vitest'
import { ALTURA_MEDALHA, LARGURA_MEDALHA, pixelsDaMedalha, retangulosDaMedalha, temArteDaMedalha } from './medalhas'
import migration from '../../../supabase/migrations/20261122001000_gamificacao.sql?raw'
import maisMedalhas from '../../../supabase/migrations/20261122001500_mais_medalhas.sql?raw'
import medalhasDasLinguagens from '../../../supabase/migrations/20261211000200_medalhas_das_linguagens.sql?raw'
import chefeDerrotado from '../../../supabase/migrations/20261211002100_chefe_derrotado.sql?raw'
import { frasesDaConquista } from '../lib/progresso'

describe('arte das medalhas', () => {
  it('toda medalha do banco tem desenho próprio e nome no aviso', () => {
    const codigosDe = (sql: string) => {
      const bloco = sql.slice(sql.indexOf('insert into public.medalhas'))
      return [...bloco.slice(0, bloco.indexOf(';')).matchAll(/\('([a-z0-9-]+)',/g)].map((m) => m[1] ?? '')
    }
    const codigos = [...codigosDe(migration), ...codigosDe(maisMedalhas), ...codigosDe(medalhasDasLinguagens), ...codigosDe(chefeDerrotado)]
    expect(codigos).toHaveLength(30)
    expect(new Set(codigos).size).toBe(30)
    for (const c of codigos) {
      expect(temArteDaMedalha(c), c).toBe(true)
      const [frase] = frasesDaConquista({ xp: 0, ganhos: [], medalhas: [c], novaPatente: null })
      expect(frase, c).not.toContain(c)
    }
  })

  it('desenha na grade de 18×22, com contorno, e a apagada fica só em cinza', () => {
    const grade = pixelsDaMedalha('destaque')
    expect(grade).toHaveLength(ALTURA_MEDALHA)
    for (const linha of grade) expect(linha).toHaveLength(LARGURA_MEDALHA)
    expect(grade.flat()).toContain('#0b0e1c')
    expect(grade.flat()).toContain('#facc15')
    const apagada = pixelsDaMedalha('destaque', true).flat()
    expect(apagada).not.toContain('#facc15')
  })

  it('medalha desconhecida usa o desenho padrão e o SVG só tem retângulos', () => {
    expect(temArteDaMedalha('nao-existe')).toBe(false)
    const svg = retangulosDaMedalha('nao-existe')
    expect(svg).toMatch(/^(<rect x="\d+" y="\d+" width="\d+" height="1" fill="#[0-9a-f]{6}"\/>)+$/)
  })

  it('as medalhas novas não mudam o desenho das 20 que já existiam', () => {
    // Resumo da grade de cores (normal e apagada) das 20 primeiras medalhas, tirado antes das séries novas.
    const resumo = (codigos: string[]) => {
      let h = 0
      for (const c of codigos)
        for (const apagada of [false, true])
          for (const cor of pixelsDaMedalha(c, apagada).flat()) for (const ch of String(cor)) h = (h * 31 + ch.charCodeAt(0)) >>> 0
      return h
    }
    expect(resumo(ANTIGAS)).toBe(RESUMO_DAS_ANTIGAS)
  })

  it('as séries de JavaScript e de HTML e CSS têm mascote e cor própria, e a apagada fica em cinza', () => {
    for (const c of ['vaga-lume', 'pote-de-vaga-lumes', 'lanterna-viva', 'noite-de-vaga-lumes', 'joao-de-barro', 'casa-de-barro', 'mestre-de-obras', 'casa-pintada', 'poliglota']) {
      expect(temArteDaMedalha(c), c).toBe(true)
      const apagada = new Set(pixelsDaMedalha(c, true).flat().filter(Boolean))
      for (const cor of apagada) expect(['#0b0e1c', '#475569', '#334155', '#64748b', '#94a3b8', '#1e293b'], `${c} ${cor}`).toContain(cor)
    }
  })
})

const ANTIGAS = ['primeira-aula', 'maratonista', 'unidade-completa', 'destaque', 'explorador', 'incansavel', 'primeiro-codigo', 'nota-dez', 'cacador-de-bugs', 'mestre-dos-lacos', 'programador-de-bordo', 'cobrinha', 'ninho-de-cobras', 'cobra-criada', 'encantador-de-serpentes', 'disciplina-completa', 'estilista', 'destaque-triplo', 'estrela-em-ascensao', 'colecionador']
const RESUMO_DAS_ANTIGAS = 3988291554

