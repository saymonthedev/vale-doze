import { describe, expect, it } from 'vitest'
import { buildTimeline } from '@/lib/match/timeline'
import type { MatchEvent, Side } from '@/lib/types'

const names = { side: (side: Side) => (side === 'A' ? 'Zé e Cida' : 'Tião e Neide'), person: (id: string | null) => id ?? 'Alguém' }
const START = Date.parse('2026-07-10T20:00:00Z')

/** Monta o registro como o banco grava: um lance por vez, com a hora em segundos. */
function log(...items: (Partial<MatchEvent> & Pick<MatchEvent, 'type'> & { at?: number })[]): MatchEvent[] {
  return items.map(({ at = 0, ...event }, index) => ({
    seq: index + 1,
    actor_id: 'Zé',
    side: null,
    points: null,
    stake: null,
    hand_number: null,
    score_a: 0,
    score_b: 0,
    details: {},
    undone_at: null,
    undone_by: null,
    created_at: new Date(START + at * 1000).toISOString(),
    ...event,
  }))
}

const hands = (events: MatchEvent[]) => buildTimeline(events, names).filter(({ kind, undone }) => !undone && (kind === 'mao' || kind === 'empate'))

describe('histórico da partida', () => {
  it('põe os pedidos de truco dentro da mão que eles explicam', () => {
    const [hand] = hands(
      log(
        { type: 'raise_called', side: 'A', stake: 3 },
        { type: 'raise_called', side: 'B', stake: 6, details: { counter: true } },
        { type: 'raise_accepted', side: 'A', stake: 6 },
        { type: 'hand_won', side: 'B', points: 6, hand_number: 1, score_b: 6 },
      ),
    )
    expect(hand).toMatchObject({ title: 'Tião e Neide', points: 6, hand: 1, hands: 1, position: 1, score: [0, 6] })
    expect(hand.notes).toEqual(['Zé e Cida pediram truco', 'Tião e Neide aumentaram para seis', 'Zé e Cida aceitaram'])
  })

  it('seis toques seguidos viram uma linha só, sem aviso de correção', () => {
    const events = log(
      { type: 'hand_won', side: 'A', points: 1, at: 0 },
      ...[2, 3, 4, 5, 6].map((value) => ({ type: 'hand_fixed' as const, side: 'A' as const, points: value, at: value, details: { position: 1, from: `A${value - 1}`, to: `A${value}` } })),
    )
    expect(hands(events)).toHaveLength(1)
    expect(hands(events)[0]).toMatchObject({ points: 6, hand: 1, hands: 1, notes: [], score: [6, 0] })
  })

  it('dois pontos seguidos contam como duas mãos, e a próxima é a terceira', () => {
    const [first, second] = hands(
      log(
        { type: 'hand_won', side: 'A', points: 1, at: 0 },
        { type: 'hand_fixed', side: 'A', points: 2, at: 1, details: { position: 1, from: 'A1', to: 'A2' } },
        { type: 'hand_won', side: 'B', points: 1, at: 90 },
      ),
    )
    expect(first).toMatchObject({ hand: 1, hands: 2, points: 2 })
    expect(second).toMatchObject({ hand: 3, hands: 1, score: [2, 1] })
  })

  it('trocar a dupla muda a linha, anota como era e refaz os placares seguintes', () => {
    const [first, second] = hands(
      log(
        { type: 'hand_won', side: 'A', points: 3, at: 0, score_a: 3 },
        { type: 'hand_won', side: 'A', points: 1, at: 60, score_a: 4 },
        { type: 'hand_fixed', side: 'B', points: 3, at: 80, details: { position: 1, from: 'A3', to: 'B3' }, score_a: 1, score_b: 3 },
      ),
    )
    expect(first).toMatchObject({ side: 'B', title: 'Tião e Neide', points: 3, score: [0, 3] })
    expect(first.notes).toEqual(['Corrigida por Zé, era +3 para Zé e Cida'])
    expect(second).toMatchObject({ side: 'A', score: [1, 3] })
  })

  it('a mão que não aconteceu fica riscada e as outras se renumeram', () => {
    const entries = buildTimeline(
      log(
        { type: 'hand_won', side: 'A', points: 1, at: 0 },
        { type: 'hand_won', side: 'B', points: 1, at: 60 },
        { type: 'hand_won', side: 'B', points: 3, at: 120 },
        { type: 'hand_fixed', at: 130, details: { position: 1, from: 'A1', to: null } },
      ),
      names,
    )
    expect(entries[0]).toMatchObject({ undone: true, undoneBy: 'Zé' })
    expect(entries.slice(1).map(({ hand, position, score }) => ({ hand, position, score }))).toEqual([
      { hand: 1, position: 1, score: [0, 1] },
      { hand: 2, position: 2, score: [0, 4] },
    ])
  })

  it('depois de corrigir o placar todo, só as mãos seguintes podem ser corrigidas', () => {
    const [before, after] = hands(
      log(
        { type: 'hand_won', side: 'A', points: 1, at: 0 },
        { type: 'score_set', at: 60, score_a: 5, score_b: 7, details: { from: { A: 1, B: 0 } } },
        { type: 'hand_won', side: 'B', points: 1, at: 120 },
      ),
    )
    expect(before.position).toBeNull()
    expect(after).toMatchObject({ position: 3, score: [5, 8] })
  })

  it('mostra a mão em andamento quando já tem história nela', () => {
    const entries = buildTimeline(log({ type: 'hand_won', side: 'A', points: 1 }, { type: 'raise_called', side: 'B', stake: 3 }), names)
    expect(entries.at(-1)).toMatchObject({ kind: 'andamento', title: 'Mão 2 em jogo', notes: ['Tião e Neide pediram truco'], score: [1, 0] })
  })
})
