import type { RealtimeChannel } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Table, call, db, newGroup, newPlayers, type Group, type Json, type Player } from './helpers'

let players: Player[]
let group: Group
let table: Table

beforeAll(async () => {
  players = await newPlayers(4)
  group = await newGroup(players)
  table = await Table.open(group, players)

  // O Realtime só começa a ler o banco quando alguém conecta, e o que acontece nesse
  // instante se perde. O aplicativo confere o placar depois de conectar; aqui, esperamos.
  let warm = false
  const { channel } = await join(players[3], `group:${group.id}`, (c) =>
    c.on('broadcast', { event: 'members' }, () => (warm = true)),
  )
  for (let attempt = 0; attempt < 20 && !warm; attempt++) {
    await call(players[3].client, 'update_profile', { p_display_name: 'Aquecendo', p_tag: players[3].login, p_avatar: null })
    await until(() => warm, 500)
  }
  expect(warm).toBe(true)
  await players[3].client.removeChannel(channel)
})
afterAll(async () => {
  await Promise.all(players.map((player) => player.client.removeAllChannels()))
  await db.end()
})

async function join(player: Player, topic: string, prepare?: (channel: RealtimeChannel) => void) {
  await player.client.realtime.setAuth()
  const channel = player.client.channel(topic, { config: { private: true, presence: { key: player.id } } })
  prepare?.(channel)
  const status = await new Promise<string>((resolve) => {
    channel.subscribe((next) => {
      if (next !== 'CLOSED') resolve(next)
    })
  })
  return { channel, status }
}

const until = async (condition: () => boolean, ms = 8000) => {
  const deadline = Date.now() + ms
  while (!condition() && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 40))
  return condition()
}

describe('ao vivo', () => {
  it('quem assiste recebe cada ponto, com o estado completo', async () => {
    const received: Json[] = []
    const { status } = await join(players[1], `match:${table.id}`, (channel) =>
      channel.on('broadcast', { event: 'state' }, ({ payload }) => received.push(payload)),
    )
    expect(status).toBe('SUBSCRIBED')

    await table.act('win_hand', 'A')
    await table.act('fix_hand', 'A', 2)
    expect(await until(() => received.length >= 2)).toBe(true)
    expect(received.map((payload) => payload.match.score_a)).toEqual([1, 2])
    expect(received[1].match).toEqual(table.state)
    expect(received[1].events[0]).toMatchObject({ type: 'hand_fixed', actor_id: players[0].id })
  })

  it('o grupo inteiro fica sabendo que o placar mudou e que começou outra partida', async () => {
    const events: string[] = []
    await join(players[2], `group:${group.id}`, (channel) =>
      channel
        .on('broadcast', { event: 'match' }, ({ payload }) => events.push(`match ${payload.score_a}x${payload.score_b}`))
        .on('broadcast', { event: 'match_started' }, () => events.push('match_started')),
    )
    await table.finish('B', 2)
    table = await Table.open(group, players)
    expect(await until(() => events.includes('match_started'))).toBe(true)
    expect(events).toContain('match 2x12')
  })

  it('avisa todo mundo quando o líder exclui o grupo', async () => {
    const doomed = await newGroup(players.slice(0, 2), 'Dura Pouco')
    const received: Json[] = []
    await join(players[1], `group:${doomed.id}`, (channel) =>
      channel.on('broadcast', { event: 'group' }, ({ payload }) => received.push(payload)),
    )
    await call(players[0].client, 'delete_group', { p_group_id: doomed.id, p_name: 'Dura Pouco' })
    expect(await until(() => received.length > 0)).toBe(true)
    expect(received[0]).toMatchObject({ deleted: true, by: players[0].id })
  })

  it('avisa quem está no grupo quando a liderança apaga partidas', async () => {
    const seats = players
    const cleaned = await newGroup(seats, 'Faxina')
    const over = await (await Table.open(cleaned, seats)).finish('A', 4)
    const received: Json[] = []
    await join(players[1], `group:${cleaned.id}`, (channel) =>
      channel.on('broadcast', { event: 'group' }, ({ payload }) => received.push(payload)),
    )
    await call(players[0].client, 'erase_matches', { p_group_id: cleaned.id, p_match_ids: [over.id] })
    expect(await until(() => received.length > 0)).toBe(true)
    expect(received[0]).toMatchObject({ erased: 1, all: false, by: players[0].id, by_name: 'Jogador 1' })

    await (await Table.open(cleaned, seats)).finish('B', 0)
    await call(players[0].client, 'erase_history', { p_group_id: cleaned.id, p_name: 'Faxina' })
    expect(await until(() => received.length > 1)).toBe(true)
    expect(received[1]).toMatchObject({ erased: 1, all: true, by: players[0].id })
  })

  it('quem é de fora do grupo não entra em canal nenhum', async () => {
    // O Realtime segura cada recusa por alguns segundos, então vão todas em paralelo.
    const topics = [`match:${table.id}`, `group:${group.id}`, 'group:qualquer', 'outro']
    const outsiders = await newPlayers(topics.length)
    const results = await Promise.all(topics.map((topic, index) => join(outsiders[index], topic)))
    expect(results.map(({ status }) => status)).not.toContain('SUBSCRIBED')
    await Promise.all(outsiders.map((outsider) => outsider.client.removeAllChannels()))
  })

  it('ninguém consegue forjar um placar pelo canal', async () => {
    const received: Json[] = []
    await join(players[3], `match:${table.id}`, (channel) =>
      channel.on('broadcast', { event: '*' }, ({ payload }) => received.push(payload)),
    )
    const { channel } = await join(players[0], `match:${table.id}`)
    await channel.send({ type: 'broadcast', event: 'state', payload: { match: { score_a: 11 }, forged: true } })
    await table.act('win_hand', 'B')
    expect(await until(() => received.length >= 1)).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(received.filter((payload) => payload.forged)).toEqual([])
    expect(received).toHaveLength(1)
  })

  it('mostra quem está online e quem saiu', async () => {
    const [group2] = await Promise.all([newGroup(players.slice(0, 2), 'Presença')])
    const { channel } = await join(players[0], `group:${group2.id}`, (c) => c.on('presence', { event: 'sync' }, () => {}))
    await channel.track({ at: Date.now() })
    const online = () => Object.keys(channel.presenceState())
    const friend = await join(players[1], `group:${group2.id}`, (c) => c.on('presence', { event: 'sync' }, () => {}))
    await friend.channel.track({ at: Date.now() })
    expect(await until(() => online().includes(players[1].id))).toBe(true)
    expect(online()).toContain(players[0].id)
    await friend.channel.untrack()
    expect(await until(() => !online().includes(players[1].id))).toBe(true)
  })

  it('perfil novo aparece para o grupo sem recarregar', async () => {
    const updates: Json[] = []
    await join(players[1], `group:${group.id}`, (channel) =>
      channel.on('broadcast', { event: 'members' }, ({ payload }) => updates.push(payload)),
    )
    await call(players[3].client, 'update_profile', { p_display_name: 'Novo Nome', p_tag: players[3].login, p_avatar: null })
    expect(await until(() => updates.some((payload) => payload.updated === players[3].id))).toBe(true)
  })
})
