import { describe, expect, it } from 'vitest'
import { buildCard, details, tierLabel, tierNote } from '@/lib/stats/card'
import type { PlayerStats } from '@/lib/types'

const stats = (over: Partial<PlayerStats>): PlayerStats => {
  const matches = over.matches ?? 20
  const wins = over.wins ?? matches / 2
  return {
    user_id: 'x',
    matches,
    wins,
    losses: matches - wins,
    points: wins * 12 + (matches - wins) * 7,
    points_against: (matches - wins) * 12 + wins * 7,
    win_rate: (100 * wins) / matches,
    best_win_streak: 0,
    worst_loss_streak: 0,
    current_streak: 0,
    form: [],
    recent_matches: Math.min(10, matches),
    recent_wins: 0,
    close_matches: 0,
    close_wins: 0,
    partners: 1,
    partner_rate: (wins + 1) / (matches + 2),
    raises: 0,
    raises_won: 0,
    raises_faced: 0,
    raises_held: 0,
    ...over,
  }
}

const numbers = (over: Partial<PlayerStats>) => Object.fromEntries(buildCard(stats(over)).stats.map(({ spoken, value }) => [spoken, value]))

describe('carta do jogador', () => {
  it('mostra exatamente o que está nas partidas', () => {
    const card = buildCard(stats({ matches: 26, wins: 21, points: 290, best_win_streak: 13 }))
    expect(card.winRate).toBe(81)
    expect(card.stats.map(({ value, label }) => `${value} ${label}`)).toEqual(['21 vitórias', '5 derrotas', '26 partidas', '13 seguidas', '290 pontos', '11,2 por jogo'])
  })

  it('singular quando é um só', () => {
    expect(numbers({ matches: 1, wins: 1, points: 1, best_win_streak: 1 })).toEqual({
      vitória: '1',
      derrotas: '0',
      partida: '1',
      ponto: '1',
      'pontos por partida': '1',
      'na melhor sequência de vitórias': '1',
    })
    expect(buildCard(stats({ matches: 1, wins: 1, best_win_streak: 1 })).stats[3].label).toBe('seguida')
  })

  it('milhares levam ponto', () => {
    expect(numbers({ matches: 400, wins: 200, points: 3800 }).pontos).toBe('3.800')
  })

  it('sem partida encerrada, a carta é de estreante e não inventa porcentagem', () => {
    const card = buildCard(null)
    expect(card.winRate).toBeNull()
    expect(card.tier).toBe('cafe')
    expect(tierLabel(card)).toBe('Estreante')
    expect(card.stats.map(({ value }) => value)).toEqual(['0', '0', '0', '0', '0', '0'])
  })

  it('o naipe sai da porcentagem que aparece na carta', () => {
    const tierAt = (wins: number, matches: number) => buildCard(stats({ matches, wins })).tier
    expect([tierAt(100, 100), tierAt(70, 100), tierAt(69, 100), tierAt(60, 100), tierAt(59, 100), tierAt(50, 100), tierAt(49, 100), tierAt(0, 100)]).toEqual([
      'zap',
      'zap',
      'copas',
      'copas',
      'espadilha',
      'espadilha',
      'picafumo',
      'picafumo',
    ])
    // 16 de 23 dá 69,6%: a carta mostra 70%, e quem mostra 70% é Zap.
    const rounded = buildCard(stats({ matches: 23, wins: 16 }))
    expect([rounded.winRate, rounded.tier]).toEqual([70, 'zap'])
  })

  it('antes de cinco partidas, é café com leite, mesmo só ganhando', () => {
    const card = buildCard(stats({ matches: 4, wins: 4 }))
    expect([card.winRate, card.tier, card.matchesToRank]).toEqual([100, 'cafe', 1])
    expect(tierNote(card)).toBe('Café com leite: falta 1 partida para a carta ganhar naipe.')
    expect(tierNote(buildCard(stats({ matches: 2, wins: 0 })))).toBe('Café com leite: faltam 3 partidas para a carta ganhar naipe.')
    expect(buildCard(stats({ matches: 5, wins: 5 })).tier).toBe('zap')
  })

  it('a nota diz qual é a próxima carta', () => {
    expect(tierNote(buildCard(stats({ matches: 20, wins: 8 })))).toBe('Carta Pica-fumo. Com 50% de vitórias, vira Espadilha.')
    expect(tierNote(buildCard(stats({ matches: 20, wins: 10 })))).toBe('Carta Espadilha. Com 60% de vitórias, vira Copas.')
    expect(tierNote(buildCard(stats({ matches: 20, wins: 13 })))).toBe('Carta Copas. Com 70% de vitórias, vira Zap.')
    expect(tierNote(buildCard(stats({ matches: 20, wins: 18 })))).toBe('Carta Zap, a mais alta: 70% de vitórias ou mais.')
  })
})

describe('estatísticas do perfil', () => {
  const labels = (over: Partial<PlayerStats>) => details(stats(over)).map(({ label }) => label)

  it('só mostra o que tem dado por trás', () => {
    expect(labels({ matches: 1, wins: 1, recent_matches: 1, recent_wins: 1 })).toEqual(['Pontos por partida', 'Pontos sofridos', 'Parceiro'])
    expect(labels({ partners: 3, close_matches: 2, raises: 4, raises_faced: 5 })).toEqual([
      'Pontos por partida',
      'Pontos sofridos',
      'Últimas partidas',
      'Partidas apertadas',
      'Parceiros',
      'Fez correr',
      'Encarou o truco',
    ])
  })

  it('os números batem com os da base', () => {
    const list = details(
      stats({ matches: 26, wins: 21, points: 290, points_against: 174, recent_wins: 9, close_matches: 8, close_wins: 5, partners: 7, raises: 20, raises_won: 9, raises_faced: 17, raises_held: 10 }),
    )
    expect(list.map(({ value }) => value)).toEqual(['11,2', '6,7', '9/10', '5/8', '7', '45%', '59%'])
    expect(list.map(({ note }) => note)).toContain('A outra dupla correu em 9 de 20 trucos pedidos')
  })
})
