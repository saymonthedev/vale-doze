import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Table, call, db, newGroup, newPlayer, newPlayers, refusal, type Group, type Player } from './helpers'

// Um grupo de oito: cabem duas mesas ao mesmo tempo.
let players: Player[]
let group: Group

beforeAll(async () => {
  players = await newPlayers(8)
  group = await newGroup(players)
})
beforeEach(async () => {
  await db`update public.matches set status = 'cancelled', cancelled_at = now()
    where group_id = ${group.id} and status = 'in_progress'`
})
afterAll(() => db.end())

const setSeen = (player: Player, secondsAgo: number) => db`
  insert into public.user_presence (user_id, online, last_seen_at)
  values (${player.id}, true, now() - make_interval(secs => ${secondsAgo}))
  on conflict (user_id) do update set online = true, last_seen_at = excluded.last_seen_at`

const create = (by: Player, seats: Player[], extra = {}) =>
  call(by.client, 'create_match', { p_group_id: group.id, p_seats: seats.map((player) => player.id), ...extra })

describe('abrir a sala', () => {
  it('não exige ninguém online', async () => {
    await db`delete from public.user_presence where user_id in ${db(players.map((player) => player.id))}`
    const { id } = await create(players[0], players.slice(0, 4), { p_name: 'Revanche' })
    const room = await call(players[1].client, 'get_match', { p_match_id: id })
    expect(room.match).toMatchObject({
      name: 'Revanche',
      status: 'in_progress',
      leader_id: players[0].id,
      scorer_id: players[0].id,
      score_a: 0,
      score_b: 0,
    })
    expect(room.seats).toEqual(players.slice(0, 4).map((player) => player.id))
  })

  it('duas mesas ao mesmo tempo, cada uma com o seu placar', async () => {
    const one = await Table.open(group, players.slice(0, 4))
    const two = await Table.open(group, players.slice(4, 8))
    await Promise.all([one.act('win_hand', 'A'), two.act('win_hand', 'B')])
    await Promise.all([one.act('fix_hand', 'A', 3), two.act('win_hand', 'B')])
    await Promise.all([one.refresh(), two.refresh()])
    expect(one.score).toEqual([3, 0])
    expect(two.score).toEqual([0, 2])
    expect(one.dealer).toBe(1)
    expect(two.dealer).toBe(2)
  })

  it('quem está jogando não pode ser chamado para outra mesa até a partida acabar', async () => {
    const first = await Table.open(group, players.slice(0, 4))
    const error = await refusal(create(players[4], [players[4], players[5], players[6], players[2]]))
    expect(error.hint).toBe('player_busy')
    expect(error.message).toContain('Jogador 3')

    await first.finish('A')
    await create(players[4], [players[4], players[5], players[6], players[2]])
  })

  it('duas salas abertas no mesmo instante não levam a mesma pessoa', async () => {
    const shared = players[3]
    const attempts = await Promise.allSettled([
      create(players[0], [players[0], players[1], players[2], shared]),
      create(players[4], [players[4], players[5], players[6], shared]),
    ])
    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1)
  })

  it('jogar em um grupo não prende a pessoa em outro', async () => {
    const other = await newGroup(players.slice(0, 4), 'Outro grupo')
    await Table.open(group, players.slice(0, 4))
    await Table.open(other, players.slice(0, 4))
  })

  it('não repete pessoa, não aceita mesa incompleta nem gente de fora', async () => {
    const [a, b, c, d] = players
    const outsider = await newPlayer('Penetra')
    expect((await refusal(create(a, [a, b, c, a]))).hint).toBe('duplicate_player')
    expect((await refusal(create(a, [a, a, b, c]))).hint).toBe('duplicate_player')
    expect((await refusal(create(a, [a, b, c]))).hint).toBe('incomplete_teams')
    expect((await refusal(create(a, [a, b, c, outsider]))).hint).toBe('not_a_member')
    expect((await refusal(create(outsider, [a, b, c, d]))).hint).toBe('group_not_found')
    await refusal(create(a, [a, b, c, d], { p_dealer: 4 }))
    await refusal(create(a, [a, b, c, d], { p_name: 'x'.repeat(41) }))
  })

  it('toque duplo em começar cria uma partida só', async () => {
    const token = randomUUID()
    const seats = players.slice(0, 4)
    const [one, two] = await Promise.all([
      create(players[0], seats, { p_client_token: token }),
      create(players[0], seats, { p_client_token: token }),
    ])
    expect(one.id).toBe(two.id)
    expect([one.created, two.created].sort()).toEqual([false, true])
  })

  it('qualquer pessoa do grupo começa e marca, jogando ou não', async () => {
    const small = await newGroup(players.slice(0, 5), 'Todo mundo abre')
    // Versões anteriores do aplicativo ainda mandam a opção que existia. Ela não vale mais nada.
    await call(players[0].client, 'update_group', {
      p_group_id: small.id,
      p_name: 'Todo mundo abre',
      p_avatar_path: null,
      p_members_can_create_matches: false,
    })
    const seats = players.slice(0, 4).map((player) => player.id)
    for (const by of [players[1], players[4]]) {
      const { id } = await call(by.client, 'create_match', { p_group_id: small.id, p_seats: seats })
      const room = await call(by.client, 'get_match', { p_match_id: id })
      expect(room.match.scorer_id).toBe(by.id)
      await call(by.client, 'cancel_match', { p_match_id: id })
    }
  })
})

describe('quem marca', () => {
  let table: Table
  const mark = (by: Player) =>
    call(by.client, 'match_action', {
      p_match_id: table.id,
      p_version: table.state.version,
      p_action: 'win_hand',
      p_side: 'A',
    })

  beforeEach(async () => {
    table = await Table.open(group, players.slice(0, 4))
  })

  it('só quem abriu a sala: parceiro, adversário, plateia e líder do grupo assistem', async () => {
    const mine = await Table.open(group, players.slice(4, 8), { by: players[5] })
    for (const viewer of [players[4], players[6], players[0], players[1]]) {
      const error = await refusal(
        call(viewer.client, 'match_action', {
          p_match_id: mine.id,
          p_version: mine.state.version,
          p_action: 'win_hand',
          p_side: 'A',
        }),
      )
      expect(error).toMatchObject({ code: '42501', hint: 'not_scorer' })
      expect(error.message).toContain('Jogador 6 está marcando')
      expect(await call(viewer.client, 'get_match', { p_match_id: mine.id })).not.toBeNull()
    }
    await mine.act('win_hand', 'A')
  })

  it('quem é de fora do grupo nem descobre que a partida existe', async () => {
    const outsider = await newPlayer()
    expect((await refusal(mark(outsider))).hint).toBe('match_not_found')
  })

  it('com quem marca online, ninguém assume', async () => {
    await setSeen(players[0], 5)
    expect(await call(players[1].client, 'get_match', { p_match_id: table.id })).toMatchObject({ scorer_online: true })
    expect((await refusal(call(players[1].client, 'claim_scoring', { p_match_id: table.id }))).hint).toBe('scorer_online')
  })

  it('se quem marca cair, alguém da mesa assume e o outro passa a assistir', async () => {
    await setSeen(players[0], 600)
    expect(await call(players[1].client, 'get_match', { p_match_id: table.id })).toMatchObject({ scorer_online: false })
    // Quem só assiste não assume.
    expect((await refusal(call(players[6].client, 'claim_scoring', { p_match_id: table.id }))).code).toBe('42501')

    const { match, events } = await call(players[1].client, 'claim_scoring', { p_match_id: table.id })
    expect(match).toMatchObject({ scorer_id: players[1].id, leader_id: players[0].id })
    expect(events[0]).toMatchObject({ type: 'scorer_changed', details: { from: players[0].id, to: players[1].id } })

    table.state = match
    expect((await refusal(mark(players[0]))).hint).toBe('not_scorer')
    table.scorer = players[1]
    await table.act('win_hand', 'A')
    // Trocar quem marca não atrapalha o desfazer.
    await table.act('undo')
    expect(table.score).toEqual([0, 0])
  })

  it('sair do aplicativo libera a marcação na hora', async () => {
    await call(players[0].client, 'heartbeat')
    await refusal(call(players[2].client, 'claim_scoring', { p_match_id: table.id }))
    await call(players[0].client, 'go_offline')
    await call(players[2].client, 'claim_scoring', { p_match_id: table.id })
  })

  it('quem marca pode passar para qualquer pessoa do grupo', async () => {
    const pass = (by: Player, to: string) => call(by.client, 'pass_scoring', { p_match_id: table.id, p_user_id: to })
    expect((await refusal(pass(players[1], players[1].id))).hint).toBe('not_scorer')
    expect((await refusal(pass(players[0], (await newPlayer()).id))).hint).toBe('not_a_member')
    const { match } = await pass(players[0], players[7].id)
    expect(match.scorer_id).toBe(players[7].id)
  })

  it('se quem marca de fora sai do grupo, o placar volta para quem abriu', async () => {
    const extra = await newPlayer('Marcador')
    await call(extra.client, 'join_group', { p_code: group.code })
    await call(players[0].client, 'pass_scoring', { p_match_id: table.id, p_user_id: extra.id })
    await call(extra.client, 'leave_group', { p_group_id: group.id })
    await table.refresh()
    expect(table.state.scorer_id).toBe(players[0].id)
  })

  it('dois aparelhos ou dois toques com a mesma versão marcam uma vez só', async () => {
    const attempts = await Promise.allSettled([1, 2, 3].map(() => mark(players[0])))
    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1)
    await table.refresh()
    expect(table.score).toEqual([1, 0])
    expect((await refusal(call(players[0].client, 'match_action', {
      p_match_id: table.id, p_version: 1, p_action: 'win_hand', p_side: 'A',
    }))).hint).toBe('version_conflict')
  })
})

describe('cancelar', () => {
  const cancel = (by: Player, table: Table) =>
    call(by.client, 'cancel_match', { p_match_id: table.id, p_reason: 'acabou a luz' })

  it('quem abriu ou administra cancela; os outros, não', async () => {
    const table = await Table.open(group, players.slice(4, 8))
    expect((await refusal(cancel(players[5], table))).code).toBe('42501')
    const { match, events } = await cancel(players[0], table)
    expect(match.status).toBe('cancelled')
    expect(events[0].details.reason).toBe('acabou a luz')
    expect((await refusal(table.act('win_hand', 'A'))).hint).toBe('match_closed')
  })

  it('partida esquecida há horas pode ser encerrada por quem está preso nela', async () => {
    const table = await Table.open(group, players.slice(4, 8))
    await db`alter table public.matches disable trigger matches_touch`
    await db`update public.matches set updated_at = now() - interval '3 hours' where id = ${table.id}`
    await db`alter table public.matches enable trigger matches_touch`
    expect((await refusal(cancel(players[1], table))).code).toBe('42501')
    await cancel(players[6], table)
  })
})

describe('correção administrativa', () => {
  const correct = (by: Player, table: Table, mode: string, extra = {}) =>
    call(by.client, 'correct_match', {
      p_match_id: table.id,
      p_mode: mode,
      p_reason: 'marcaram para a dupla errada',
      ...extra,
    })

  it('só quem administra, só depois de encerrada e sempre com motivo', async () => {
    const table = await Table.open(group, players.slice(4, 8))
    await refusal(correct(players[0], table, 'score', { p_score_a: 12, p_score_b: 1 }))
    await table.finish('A', 4)
    expect((await refusal(correct(players[4], table, 'score', { p_score_a: 4, p_score_b: 12 }))).code).toBe('42501')
    await refusal(correct(players[0], table, 'score', { p_score_a: 4, p_score_b: 12, p_reason: ' ' }))
    for (const [a, b] of [[12, 12], [11, 4], [12, -1], [12, null], [12, 4]]) {
      await refusal(correct(players[0], table, 'score', { p_score_a: a, p_score_b: b }))
    }

    const { match, events } = await correct(players[0], table, 'score', { p_score_a: 4, p_score_b: 12 })
    expect(match).toMatchObject({ status: 'finished', winner: 'B', score_a: 4, score_b: 12 })
    expect(events[0]).toMatchObject({
      type: 'admin_score_corrected',
      actor_id: players[0].id,
      details: { reason: 'marcaram para a dupla errada', from: { A: 12, B: 4 } },
    })
  })

  it('reabre no lance anterior e a partida segue', async () => {
    const table = await Table.open(group, players.slice(0, 4))
    await table.finish('A', 4)
    const { match } = await correct(players[0], table, 'reopen')
    expect(match).toMatchObject({ status: 'in_progress', winner: null, score_a: 11, score_b: 4 })
    table.state = match
    await table.act('win_hand', 'B')
    await table.act('win_hand', 'A')
    expect(table.state).toMatchObject({ status: 'finished', winner: 'A', score_b: 5 })
  })

  it('não reabre se alguém da mesa já está jogando outra', async () => {
    const table = await Table.open(group, players.slice(0, 4))
    await table.finish('A')
    await Table.open(group, players.slice(3, 7))
    expect((await refusal(correct(players[0], table, 'reopen'))).hint).toBe('player_busy')
  })
})
