import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Table, call, db, newGroup, newPlayers, type Group, type Json, type Player, type Side } from './helpers'

let ana: Player, bia: Player, caio: Player, davi: Player, eva: Player
let group: Group
let other: Group
const tables: Table[] = []

/** Joga uma partida inteira e coloca o encerramento na data pedida. */
async function played(where: Group, seats: Player[], winner: Side, loserScore: number, finishedAt: string) {
  const table = await Table.open(where, seats)
  await table.finish(winner, loserScore)
  await db`update public.matches
    set finished_at = ${finishedAt}, started_at = ${finishedAt}::timestamptz - interval '20 minutes' where id = ${table.id}`
  return table
}

beforeAll(async () => {
  ;[ana, bia, caio, davi, eva] = await newPlayers(5)
  group = await newGroup([ana, bia, caio, davi, eva])
  other = await newGroup([ana, bia, caio, davi], 'Outro grupo')

  // Dupla A: cadeiras 0 e 2. Dupla B: cadeiras 1 e 3.
  tables.push(await played(group, [ana, caio, bia, davi], 'A', 5, '2026-03-01T22:00:00Z')) // Ana e Bia vencem
  tables.push(await played(group, [ana, caio, bia, davi], 'A', 9, '2026-03-02T01:30:00Z')) // de novo (ainda dia 1 em SP)
  tables.push(await played(group, [caio, ana, davi, bia], 'A', 2, '2026-03-08T20:00:00Z')) // Caio e Davi vencem
  tables.push(await played(group, [ana, bia, caio, eva], 'B', 0, '2026-03-15T20:00:00Z')) // Bia e Eva vencem
  await played(other, [ana, bia, caio, davi], 'A', 1, '2026-03-10T20:00:00Z') // outro grupo: Ana e Caio vencem
})
afterAll(() => db.end())

const board = (filters: Json = {}) => call(ana.client, 'group_dashboard', { p_group_id: group.id, ...filters })
const rowOf = (data: Json, player: Player) => data.players.find((row: Json) => row.user_id === player.id)
const duoKey = (one: Player, two: Player) => [one.id, two.id].sort().join(':')

describe('dashboard do grupo', () => {
  it('soma só as partidas encerradas deste grupo', async () => {
    const live = await Table.open(group, [ana, bia, caio, davi])
    await live.act('win_hand', 'A')
    const data = await board()
    expect(data.totals).toEqual({ matches: 4, points: 64, avg_duration_seconds: 1200, live: 1 })
    await call(ana.client, 'cancel_match', { p_match_id: live.id })
    expect((await board()).totals).toMatchObject({ matches: 4, live: 0 })
  })

  it('calcula vitórias, derrotas, pontos, aproveitamento e sequências de cada pessoa', async () => {
    const data = await board()
    expect(rowOf(data, ana)).toMatchObject({
      matches: 4,
      wins: 2,
      losses: 2,
      points: 26,
      points_against: 38,
      win_rate: 50,
      best_win_streak: 2,
      worst_loss_streak: 2,
      current_streak: -2,
      form: ['D', 'D', 'V', 'V'],
    })
    expect(rowOf(data, bia)).toMatchObject({ matches: 4, wins: 3, losses: 1, win_rate: 75, current_streak: 1 })
    expect(rowOf(data, davi)).toMatchObject({ matches: 3, wins: 1, losses: 2, win_rate: 33.3, current_streak: 1 })
    expect(rowOf(data, eva)).toMatchObject({ matches: 1, wins: 1, losses: 0, win_rate: 100, points: 12 })
    expect(data.players[0].user_id).toBe(bia.id)
  })

  it('mede forma recente, partidas apertadas e parcerias para a carta do jogador', async () => {
    const data = await board()
    expect(rowOf(data, ana)).toMatchObject({
      recent_matches: 4,
      recent_wins: 2,
      close_matches: 1, // só o 12 a 9
      close_wins: 1,
      partners: 2, // Bia (2 de 3) e Caio (0 de 1): média de 3/5 e 1/3
      partner_rate: 0.4667,
      raises: 0,
      raises_faced: 0,
    })
    expect(rowOf(data, caio)).toMatchObject({ close_matches: 1, close_wins: 0, partners: 2 })
    expect(rowOf(data, eva)).toMatchObject({ recent_matches: 1, close_matches: 0, partners: 1, partner_rate: 0.6667 })
  })

  it('conta os trucos pedidos, os que fizeram correr e os encarados, sem os desfeitos', async () => {
    const four = await newPlayers(4)
    const house = await newGroup(four, 'Mesa do truco')
    const table = await Table.open(house, four)
    await table.act('call_raise', 'A')
    await table.act('fold_raise') // B correu
    await table.act('call_raise', 'B')
    await table.act('counter_raise') // A pediu seis
    await table.act('accept_raise')
    await table.act('win_hand', 'A')
    await table.act('call_raise', 'A')
    await table.act('undo') // não aconteceu
    await table.finish('A', 4)
    const data = await call(four[0].client, 'group_dashboard', { p_group_id: house.id })
    for (const player of [four[0], four[2]]) {
      expect(rowOf(data, player)).toMatchObject({ raises: 2, raises_won: 1, raises_faced: 1, raises_held: 1 })
    }
    for (const player of [four[1], four[3]]) {
      expect(rowOf(data, player)).toMatchObject({ raises: 1, raises_won: 0, raises_faced: 2, raises_held: 1 })
    }
  })

  it('reconhece a mesma dupla em qualquer cadeira e qualquer lado', async () => {
    const data = await board()
    const duo = (one: Player, two: Player) => data.duos.find((row: Json) => row.duo_key === duoKey(one, two))
    expect(duo(ana, bia)).toMatchObject({ matches: 3, wins: 2, losses: 1, points: 26, win_rate: 66.7 })
    expect(duo(caio, davi)).toMatchObject({ matches: 3, wins: 1, losses: 2 })
    expect(duo(bia, eva)).toMatchObject({ matches: 1, wins: 1 })
    expect(data.duos).toHaveLength(4)
  })

  it('agrupa por dia no horário de São Paulo', async () => {
    const data = await board()
    expect(data.daily).toEqual([
      { day: '2026-03-01', matches: 2 },
      { day: '2026-03-08', matches: 1 },
      { day: '2026-03-15', matches: 1 },
    ])
  })

  it('filtra por período, jogador, dupla e número de partidas', async () => {
    const period = await board({ p_from: '2026-03-05T00:00:00Z', p_to: '2026-03-12T00:00:00Z' })
    expect(period.totals.matches).toBe(1)
    expect((await board({ p_player: eva.id })).totals.matches).toBe(1)
    expect((await board({ p_duo: duoKey(bia, ana) })).totals.matches).toBe(3)
    const last = await board({ p_last: 2 })
    expect(last.totals.matches).toBe(2)
    expect(last.results.map((row: Json) => row.id)).toEqual([tables[3].id, tables[2].id])
  })

  it('correção e anulação refletem na hora, sem sobra', async () => {
    const correct = (mode: string, extra = {}) =>
      call(ana.client, 'correct_match', { p_match_id: tables[3].id, p_mode: mode, p_reason: 'teste', ...extra })
    await correct('score', { p_score_a: 12, p_score_b: 10 })
    expect(rowOf(await board(), eva)).toMatchObject({ wins: 0, losses: 1, points: 10 })
    await correct('void')
    const data = await board()
    expect(data.totals.matches).toBe(3)
    expect(rowOf(data, eva)).toBeUndefined()
    await db`update public.matches set status = 'finished', winner = 'B', score_a = 0, score_b = 12, cancelled_at = null,
      finished_at = '2026-03-15T20:00:00Z' where id = ${tables[3].id}`
  })

  it('grupo sem partidas devolve vazio, não erro', async () => {
    const empty = await newGroup([ana], 'Vazio')
    const data = await call(ana.client, 'group_dashboard', { p_group_id: empty.id })
    expect(data).toMatchObject({ totals: { matches: 0, points: 0, live: 0 }, players: [], duos: [], daily: [], results: [] })
    expect(Object.keys(data.people)).toEqual([ana.id])
  })
})

describe('perfil do jogador', () => {
  it('traz o geral e cada grupo separado', async () => {
    const profile = await call(bia.client, 'player_profile', { p_tag: `@${ana.login.toUpperCase()}` })
    expect(profile.player).toMatchObject({ id: ana.id, tag: ana.login })
    expect(profile.overall).toMatchObject({ matches: 5, wins: 3, losses: 2, win_rate: 60 })
    const byGroup = Object.fromEntries(profile.groups.map((row: Json) => [row.group.id, row.stats.matches]))
    expect(byGroup).toEqual({ [group.id]: 4, [other.id]: 1 })
    // Com a Bia: três como dupla, duas vencidas; e duas contra, com uma para cada lado.
    const withBia = profile.others.filter((row: Json) => row.user_id === bia.id)
    const total = (key: string) => withBia.reduce((sum: number, row: Json) => sum + row[key], 0)
    expect(['together', 'together_wins', 'against', 'against_wins'].map(total)).toEqual([3, 2, 2, 1])
    expect(new Set(profile.others.map((row: Json) => row.group_id))).toEqual(new Set([group.id, other.id]))
    expect(profile.results).toHaveLength(5)
  })

  it('mostra o retrospecto entre quem olha e o jogador', async () => {
    const seen = await call(bia.client, 'player_profile', { p_tag: ana.login })
    expect(seen.versus).toEqual({ against: { matches: 2, wins: 1 }, together: { matches: 3, wins: 2 } })
    const mine = await call(ana.client, 'player_profile', { p_tag: ana.login })
    expect(mine.versus).toBeNull()
  })

  it('quem não está no outro grupo não vê as partidas de lá', async () => {
    const profile = await call(eva.client, 'player_profile', { p_tag: ana.login })
    expect(profile.overall.matches).toBe(4)
    expect(profile.groups.map((row: Json) => row.group.id)).toEqual([group.id])
  })

  it('sem partidas, vem sem números inventados', async () => {
    const [novo] = await newPlayers(1)
    const profile = await call(novo.client, 'player_profile', { p_tag: novo.login })
    expect(profile).toMatchObject({ overall: null, groups: [], others: [], results: [] })
  })
})
