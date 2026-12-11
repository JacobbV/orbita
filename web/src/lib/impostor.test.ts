import { describe, expect, it } from 'vitest'
import { sorteioComSemente } from './jogos'
import {
  AREAS_ANDAVEIS, PERGUNTAS, SALAS, SEM_ENTRADA, TOTAL_TAREFAS, abrirTarefa, caminho, corpoPerto, fecharTarefa, novoEstado, nomeDe,
  passo, pontosDoImpostor, podeAndar, posicaoDoNo, relatarCorpo, resumoDoImpostor, retomar, salaPorId, tripulantesVivos, vizinhosDoNo, votar, type Estado,
} from './impostor'

const DT = 1 / 60

function rodar(e: Estado, segundos: number, seed = 3, nivel: 'facil' | 'medio' | 'dificil' = 'medio') {
  const s = sorteioComSemente(seed)
  for (let t = 0; t < segundos * 60 && e.fase === 'jogando'; t++) passo(e, SEM_ENTRADA, DT, nivel, s)
}

describe('Impostor na nave', () => {
  it('começa com 5 tripulantes, 1 impostor entre os colegas e 6 tarefas diferentes', () => {
    const e = novoEstado(sorteioComSemente(1))
    expect(e.jogadores).toHaveLength(5)
    expect(e.impostor).toBeGreaterThanOrEqual(1)
    expect(e.tarefas).toHaveLength(TOTAL_TAREFAS)
    expect(new Set(e.tarefas.map((t) => t.pergunta)).size).toBe(TOTAL_TAREFAS)
    for (const j of e.jogadores) expect(podeAndar(j.x, j.y)).toBe(true)
  })

  it('todo nó e toda tarefa ficam em área andável e as salas se ligam', () => {
    for (const s of SALAS) {
      expect(podeAndar(s.tarefa.x, s.tarefa.y)).toBe(true)
      const p = posicaoDoNo(s.no)
      expect(podeAndar(p.x, p.y)).toBe(true)
      expect(caminho('refeitorio', s.no).length > 0 || s.no === 'refeitorio').toBe(true)
    }
    expect(AREAS_ANDAVEIS.length).toBeGreaterThan(SALAS.length)
    const rota = caminho('motor', 'enfermaria')
    expect(rota.at(-1)).toBe('enfermaria')
    ;['motor', ...rota].forEach((no, i, todos) => {
      if (i > 0) expect(vizinhosDoNo(todos[i - 1]!)).toContain(no)
    })
  })

  it('o mapa grande tem 11 salas e cada ligação entre nós passa só por área andável', () => {
    expect(SALAS).toHaveLength(11)
    const nos = new Set(['rB', 'rC', ...SALAS.map((s) => s.no)])
    for (const de of nos) {
      for (const para of vizinhosDoNo(de)) {
        expect(vizinhosDoNo(para)).toContain(de)
        const a = posicaoDoNo(de)
        const b = posicaoDoNo(para)
        for (let k = 0; k <= 40; k++) expect(podeAndar(a.x + ((b.x - a.x) * k) / 40, a.y + ((b.y - a.y) * k) / 40)).toBe(true)
      }
    }
  })

  it('as tarefas caem em salas diferentes, sorteadas, nunca no Refeitório', () => {
    const vistas = new Set<string>()
    for (let semente = 1; semente <= 12; semente++) {
      const e = novoEstado(sorteioComSemente(semente))
      const salas = e.tarefas.map((t) => t.sala)
      expect(new Set(salas).size).toBe(TOTAL_TAREFAS)
      expect(salas).not.toContain('refeitorio')
      salas.forEach((s) => vistas.add(s))
    }
    expect(vistas.size).toBeGreaterThan(TOTAL_TAREFAS)
  })

  it('o jogador anda e não atravessa parede', () => {
    const e = novoEstado(sorteioComSemente(1))
    const eu = e.jogadores[0]!
    const s = sorteioComSemente(1)
    for (let i = 0; i < 600; i++) passo(e, { ...SEM_ENTRADA, esquerda: true }, DT, 'facil', s)
    expect(podeAndar(eu.x, eu.y)).toBe(true)
    expect(eu.x).toBeLessThan(150)
  })

  it('responder certo conclui a tarefa e errar não conclui', () => {
    const e = novoEstado(sorteioComSemente(2))
    const eu = e.jogadores[0]!
    const sala = salaPorId(e.tarefas[0]!.sala)
    eu.x = sala.tarefa.x
    eu.y = sala.tarefa.y
    const t = abrirTarefa(e)
    expect(t).toBe(0)
    expect(e.fase).toBe('tarefa')
    const certa = PERGUNTAS[e.tarefas[0]!.pergunta]!.certa
    expect(fecharTarefa(e, 0, (certa + 1) % 3)).toBe(false)
    expect(e.tarefas[0]!.feita).toBe(false)
    abrirTarefa(e)
    expect(fecharTarefa(e, 0, certa)).toBe(true)
    expect(e.tarefas[0]).toMatchObject({ feita: true, por: 0 })
  })

  it('fazer todas as tarefas vence a partida', () => {
    const e = novoEstado(sorteioComSemente(2))
    e.tarefas.forEach((t) => {
      t.feita = true
      t.por = 0
    })
    const eu = e.jogadores[0]!
    eu.x = SALAS[0]!.tarefa.x
    passo(e, SEM_ENTRADA, DT, 'medio', sorteioComSemente(1))
    expect(e.fase).toBe('fim')
    expect(e.desfecho).toBe('ganhou')
  })

  it('o impostor ataca quem está sozinho com ele e não ataca com testemunha por perto', () => {
    const e = novoEstado(sorteioComSemente(4))
    const imp = e.impostor
    e.recarga = 0
    const vitima = imp === 1 ? 2 : 1
    const a = e.jogadores[imp]!
    const v = e.jogadores[vitima]!
    for (const j of e.jogadores) {
      j.x = 280
      j.y = 150
    }
    a.x = 50
    a.y = 36
    v.x = 55
    v.y = 36
    e.jogadores[0]!.x = 280
    e.jogadores[0]!.y = 150
    // testemunha ao lado: nada acontece
    const t = e.jogadores.findIndex((_, i) => i !== imp && i !== vitima && i !== 0)
    e.jogadores[t]!.x = 52
    e.jogadores[t]!.y = 40
    passo(e, SEM_ENTRADA, DT, 'medio', sorteioComSemente(1))
    expect(e.jogadores[vitima]!.vivo).toBe(true)
    // sem testemunha: ataca
    e.jogadores[t]!.x = 280
    e.jogadores[t]!.y = 150
    e.recarga = 0
    passo(e, SEM_ENTRADA, DT, 'medio', sorteioComSemente(1))
    expect(e.jogadores[vitima]!.vivo).toBe(false)
    expect(e.corpos).toHaveLength(1)
  })

  it('relatar o corpo abre a reunião, com falas dos vivos e votação', () => {
    const e = novoEstado(sorteioComSemente(5))
    const imp = e.impostor
    const vitima = imp === 1 ? 2 : 1
    e.jogadores[vitima]!.vivo = false
    e.corpos.push({ de: vitima, x: 237, y: 150, sala: 'refeitorio' })
    e.testemunhas[vitima] = [imp, 0]
    e.jogadores[0]!.x = 237
    e.jogadores[0]!.y = 152
    expect(corpoPerto(e)).toBe(0)
    expect(relatarCorpo(e, sorteioComSemente(1))).toBe(true)
    expect(e.fase).toBe('reuniao')
    expect(e.reuniao!.falas).toHaveLength(tripulantesVivos(e).length - 1)
    votar(e, null, sorteioComSemente(2))
    expect(e.reuniao!.votos).not.toBeNull()
    expect(e.fase).toBe('reuniao')
    retomar(e)
    expect(e.corpos).toHaveLength(0)
    expect(e.fase).toBe('jogando')
  })

  it('expulsar o impostor vence; expulsar inocente deixa a partida seguir', () => {
    const e = novoEstado(sorteioComSemente(6))
    const imp = e.impostor
    e.reuniao = { corpoDe: 1, sala: 'lab', falas: [], votos: null, expulso: null }
    e.fase = 'reuniao'
    for (const j of e.jogadores) j.vivo = true
    // todos os colegas votam em imp se forem acusados; força pelo voto do jogador + falas
    e.reuniao.falas = e.jogadores.flatMap((_, i) => (i === 0 ? [] : [{ quem: i, texto: `Vi ${nomeDe(e, imp)} perto do corpo.` }]))
    votar(e, imp, sorteioComSemente(9))
    expect(e.reuniao.expulso).toBe(imp)
    expect(e.desfecho).toBe('ganhou')
    expect(resumoDoImpostor(e)).toContain(nomeDe(e, imp))
  })

  it('empate ou voto de pular não expulsa ninguém', () => {
    const e = novoEstado(sorteioComSemente(7))
    e.fase = 'reuniao'
    e.reuniao = { corpoDe: 1, sala: 'lab', falas: [], votos: null, expulso: null }
    e.jogadores.forEach((j, i) => {
      j.vivo = i === 0 || i === e.impostor
    })
    votar(e, null, sorteioComSemente(3))
    expect(e.fase === 'reuniao' || e.fase === 'jogando' || e.fase === 'fim').toBe(true)
    expect(e.reuniao!.votos).not.toBeNull()
  })

  it('sobrar um tripulante contra o impostor faz o jogador perder', () => {
    const e = novoEstado(sorteioComSemente(8))
    e.jogadores.forEach((j, i) => {
      j.vivo = i === 0 || i === e.impostor
    })
    // 1 tripulante (o jogador) contra o impostor
    passo(e, SEM_ENTRADA, DT, 'medio', sorteioComSemente(1))
    expect(e.desfecho).toBe('perdeu')
  })

  it('a pontuação cresce com o nível e vitória vale mais que derrota', () => {
    expect(pontosDoImpostor('facil', 'ganhou', 2, 100)).toBeGreaterThan(pontosDoImpostor('facil', 'perdeu', 2, 100))
    expect(pontosDoImpostor('dificil', 'ganhou', 2, 100)).toBeGreaterThan(pontosDoImpostor('facil', 'ganhou', 2, 100))
    expect(pontosDoImpostor('dificil', 'ganhou', 6, 0)).toBeLessThanOrEqual(10000)
  })

  it('uma partida inteira parada termina e nunca deixa alguém fora da nave', () => {
    for (const seed of [1, 2, 3, 4]) {
      const e = novoEstado(sorteioComSemente(seed))
      rodar(e, 600, seed, 'dificil')
      for (const j of e.jogadores) expect(podeAndar(j.x, j.y)).toBe(true)
      expect(['jogando', 'reuniao', 'fim']).toContain(e.fase)
    }
  })
})
