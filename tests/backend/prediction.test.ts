import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { STAKES, actionParams, predict, readHand, type Action } from '@/lib/match/rules'
import { buildTimeline } from '@/lib/match/timeline'
import type { Match, Room, Side } from '@/lib/types'
import { call, db, newGroup, newPlayers, type Group, type Player } from './helpers'

// O aplicativo adianta o placar antes de o banco responder. Aqui as duas contas jogam as
// mesmas partidas, com jogadas sorteadas, e precisam concordar em tudo.

let players: Player[]
let groups: Group[]

beforeAll(async () => {
  players = await newPlayers(4)
  groups = await Promise.all(Array.from({ length: 6 }, (_, index) => newGroup(players, `Previsão ${index}`)))
})
afterAll(() => db.end())

function dice(seed: number) {
  let state = seed
  const next = () => ((state = (state * 48271) % 2147483647) / 2147483647)
  return { next, pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)] }
}

function randomAction({ next, pick }: ReturnType<typeof dice>, match: Match): Action {
  const side = pick(['A', 'B'] as const)
  // Com pedido no ar, na maior parte das vezes alguém responde.
  if (match.hand.raise_to !== null && next() < 0.8) return { type: pick(['accept_raise', 'counter_raise', 'fold_raise'] as const) }
  return pick<() => Action>([
    () => ({ type: 'win_hand', side }),
    () => ({ type: 'win_hand', side }),
    // Na maior parte das vezes, a última; às vezes, uma mão antiga ou que nem existe.
    () => ({ type: 'fix_hand', hand: match.hands.length, side: pick<Side | null>(['A', 'B', null]), value: 1 + Math.floor(next() * 6) }),
    () => ({ type: 'fix_hand', hand: Math.floor(next() * (match.hands.length + 2)), side, value: 1 + Math.floor(next() * 4) }),
    () => ({ type: 'drop_hand', hand: Math.floor(next() * (match.hands.length + 2)) }),
    () => ({ type: 'remove_point', side }),
    () => ({ type: 'remove_point', side }),
    () => ({ type: 'call_raise', side }),
    () => ({ type: 'call_raise', side }),
    () => ({ type: 'trick', side: pick<Side | null>(['A', 'B', null]) }),
    () => ({ type: 'tie_hand' }),
    () => ({ type: 'set_stake', value: pick(STAKES) }),
    () => ({ type: 'set_dealer', seat: Math.floor(next() * 4) }),
    () => ({ type: 'set_score', a: Math.floor(next() * 12), b: Math.floor(next() * 12) }),
    () => ({ type: pick(['play_eleven', 'fold_eleven', 'play_eleven'] as const) }),
    () => ({ type: pick(['accept_raise', 'counter_raise', 'fold_raise'] as const) }),
  ])()
}

/** O que muda por natureza (relógio, versão) ou depende de histórico fica de fora. */
function comparable({ version, finished_at, options, ...match }: Match) {
  void [version, finished_at]
  const { undo, ...rules } = options
  void undo
  return { ...match, rules }
}

/** O histórico refaz a partida lance a lance: tem de chegar às mesmas mãos e ao mesmo placar. */
function checkTimeline({ match, events }: Room) {
  const entries = buildTimeline(events, { side: (side) => side, person: (id) => id ?? '' })
  const lasting = entries.filter(({ undone }) => !undone)
  const editable = lasting.filter(({ position }) => position !== null)
  const context = JSON.stringify({ hands: match.hands, entries: lasting })
  expect(editable.map(({ position, side, points }) => ({ position, side, points: points ?? 0 })), context).toEqual(
    match.hands.map((_, index) => readHand(match.hands, index + 1)!).slice(match.hands.lastIndexOf('=') + 1),
  )
  expect(lasting.at(-1)!.score, context).toEqual([match.score_a, match.score_b])
  const last = lasting.findLast(({ kind }) => kind === 'mao' || kind === 'empate')
  if (match.status === 'in_progress') expect(last ? last.hand! + last.hands : 1, context).toBe(match.hand.number)
}

describe('previsão do placar no aplicativo', () => {
  it.each([11, 29, 47, 83, 101, 137])('concorda com o banco em jogadas sorteadas (semente %i)', async (seed) => {
    const random = dice(seed)
    const group = groups[[11, 29, 47, 83, 101, 137].indexOf(seed)]
    const seats = players.map((player) => player.id)
    let played = 0
    let refused = 0

    while (played < 140) {
      const { id } = await call(players[0].client, 'create_match', { p_group_id: group.id, p_seats: seats, p_dealer: Math.floor(random.next() * 4) })
      let match = (await call(players[0].client, 'get_match', { p_match_id: id })).match as Match

      while (match.status === 'in_progress' && played < 140) {
        const action = random.next() < 0.06 ? ({ type: 'undo' } as const) : randomAction(random, match)
        const guess = predict(match, action)
        const { data, error } = await players[0].client.rpc('match_action', { p_match_id: id, p_version: match.version, ...actionParams(action) })
        const context = `${JSON.stringify(action)} em ${JSON.stringify(match)}`

        if (action.type !== 'undo') {
          expect(Boolean(guess), `${context}\n${error?.message ?? 'o banco aceitou'}`).toBe(!error)
          if (error) refused++
        }
        if (error) continue
        played++
        const real = (data as { match: Match }).match
        if (guess) expect(comparable(guess), context).toEqual(comparable(real))
        match = real
        if (played % 6 === 0) checkTimeline((await call(players[0].client, 'get_match', { p_match_id: id })) as Room)
      }
      checkTimeline((await call(players[0].client, 'get_match', { p_match_id: id })) as Room)
      if (match.status === 'finished' && random.next() < 0.5) {
        await call(players[0].client, 'correct_match', { p_match_id: id, p_mode: 'reopen', p_reason: 'conferência do teste' })
        const reopened = (await call(players[0].client, 'get_match', { p_match_id: id })) as Room
        checkTimeline(reopened)
        match = reopened.match
      }
      if (match.status === 'in_progress') await call(players[0].client, 'cancel_match', { p_match_id: id })
    }
    expect(refused).toBeGreaterThan(10)
  })
})
