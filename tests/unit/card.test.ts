import { describe, expect, it } from 'vitest'
import { buildCard } from '@/lib/stats/card'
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
    recent_wins: (Math.min(10, matches) * wins) / matches,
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

describe('carta do jogador', () => {
  it('sem partida encerrada, não existe carta', () => {
    expect(buildCard(null)).toBeNull()
    expect(buildCard(stats({ matches: 0, wins: 0 }))).toBeNull()
  })

  it('quem ganha metade fica na média', () => {
    const card = buildCard(stats({ matches: 20, wins: 10 }))!
    expect(card.overall).toBeGreaterThanOrEqual(65)
    expect(card.overall).toBeLessThanOrEqual(70)
    expect(card.tier).toBe('espadilha')
  })

  it('ganhar mais nunca baixa a nota geral', () => {
    const overalls = Array.from({ length: 21 }, (_, wins) => buildCard(stats({ matches: 20, wins }))!.overall)
    expect(overalls).toEqual([...overalls].sort((a, b) => a - b))
    expect(new Set(overalls).size).toBeGreaterThan(15)
  })

  it('notas ficam entre 30 e 99, nos dois extremos', () => {
    for (const wins of [0, 400]) {
      const card = buildCard(
        stats({ matches: 400, wins, points: wins * 12, points_against: (400 - wins) * 12, raises: 90, raises_won: wins ? 90 : 0, raises_faced: 90, raises_held: wins ? 90 : 0, close_matches: 40, close_wins: wins ? 40 : 0 }),
      )!
      for (const value of [card.overall, ...card.all.map((attribute) => attribute.value)]) {
        expect(value).toBeGreaterThanOrEqual(30)
        expect(value).toBeLessThanOrEqual(99)
      }
    }
  })

  it('uma vitória só não faz ninguém virar Zap', () => {
    const card = buildCard(stats({ matches: 1, wins: 1 }))!
    expect(card.tier).toBe('cafe')
    expect(card.matchesToRank).toBe(4)
    expect(card.overall).toBeLessThan(80)
  })

  it('dominar por muitas partidas leva ao Zap, apanhar leva a Pica-fumo', () => {
    expect(buildCard(stats({ matches: 60, wins: 50, close_matches: 12, close_wins: 10 }))!.tier).toBe('zap')
    expect(buildCard(stats({ matches: 40, wins: 26 }))!.tier).toBe('copas')
    expect(buildCard(stats({ matches: 40, wins: 12 }))!.tier).toBe('picafumo')
  })

  it('blefe e coragem só aparecem para quem registra truco', () => {
    const quiet = buildCard(stats({}))!
    expect(quiet.all.map(({ key }) => key)).not.toContain('ble')
    expect(quiet.front.map(({ short }) => short)).toEqual(['ATA', 'DEF', 'FRI', 'ROD', 'PAR', 'EMB'])
    const loud = buildCard(stats({ raises: 20, raises_won: 14, raises_faced: 10, raises_held: 8 }))!
    expect(loud.front.map(({ short }) => short)).toEqual(['ATA', 'DEF', 'FRI', 'BLE', 'PAR', 'EMB'])
    expect(loud.all.find(({ key }) => key === 'ble')!.detail).toBe('Fez correr em 70% dos trucos da dupla')
    expect(loud.all).toHaveLength(8)
  })
})
