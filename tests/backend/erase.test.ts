import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Table, call, db, newClient, newGroup, newPlayers, refusal, type Group, type Json, type Player, type Side } from './helpers'

let ana: Player, bia: Player, caio: Player, davi: Player, eva: Player
let group: Group

beforeAll(async () => {
  ;[ana, bia, caio, davi, eva] = await newPlayers(5)
})
afterAll(() => db.end())

const board = (where = group) => call(ana.client, 'group_dashboard', { p_group_id: where.id })
const profile = (player: Player) => call(player.client, 'player_profile', { p_tag: player.login })
const erase = (by: Player, ids: string[], where = group) => call(by.client, 'erase_matches', { p_group_id: where.id, p_match_ids: ids })
const played = async (seats: Player[], winner: Side, loser: number, where = group) => (await Table.open(where, seats)).finish(winner, loser)
const statusOf = async (id: string) => (await db`select status from public.matches where id = ${id}`)[0]?.status

describe('apagar partidas', () => {
  it('apagada a única partida, o ranking zera como se ela nunca tivesse existido', async () => {
    group = await newGroup([ana, bia, caio, davi], 'Uma só')
    const before = { board: await board(), ana: await profile(ana), bia: await profile(bia) }
    const only = await played([ana, bia, caio, davi], 'A', 7)
    expect((await board()).totals.matches).toBe(1)

    expect(await erase(ana, [only.id])).toBe(1)

    expect(await board()).toEqual(before.board)
    expect(await profile(ana)).toEqual(before.ana)
    expect(await profile(bia)).toEqual(before.bia)
    expect(await call(bia.client, 'get_match', { p_match_id: only.id })).toBeNull()
    for (const table of ['match_events', 'match_players', 'match_teams']) {
      expect((await db`select count(*)::int as rows from public.${db(table)} where match_id = ${only.id}`)[0].rows).toBe(0)
    }
    // A próxima é a partida 1 de novo.
    const next = await Table.open(group, [ana, bia, caio, davi])
    expect(next.state.number).toBe(1)
  })

  it('apagada uma do meio, ranking, sequências e duplas ficam como sem ela', async () => {
    group = await newGroup([ana, bia, caio, davi, eva], 'Uma do meio')
    const first = await played([ana, bia, caio, davi], 'A', 3)
    await played([ana, bia, caio, davi], 'A', 9)
    const without = await board()
    const anaWithout = await profile(ana)

    const extra = await played([ana, bia, davi, eva], 'B', 1)
    expect(await board()).not.toEqual(without)
    expect(await erase(ana, [extra.id])).toBe(1)
    expect(await board()).toEqual(without)
    expect(await profile(ana)).toEqual(anaWithout)
    expect(await statusOf(first.id)).toBe('finished')
  })

  it('só quem lidera apaga: nem admin, nem participante, nem gente de fora', async () => {
    group = await newGroup([ana, bia, caio, davi], 'Só a liderança')
    await call(ana.client, 'set_member_role', { p_group_id: group.id, p_user_id: bia.id, p_role: 'admin' })
    const match = await played([ana, bia, caio, davi], 'A', 0)

    for (const player of [bia, caio]) {
      expect(await refusal(erase(player, [match.id]))).toMatchObject({ code: '42501', hint: 'not_allowed', message: 'Só o líder do grupo pode fazer isso.' })
      expect(await refusal(call(player.client, 'erase_history', { p_group_id: group.id, p_name: 'Só a liderança' }))).toMatchObject({ code: '42501' })
    }
    expect(await refusal(erase(eva, [match.id]))).toMatchObject({ hint: 'group_not_found' })
    expect(await refusal(call(newClient(), 'erase_matches', { p_group_id: group.id, p_match_ids: [match.id] }))).toMatchObject({ code: '42501' })
    // Sem passar pela função também não dá.
    const { error } = await ana.client.from('matches').delete().eq('id', match.id)
    expect(error?.code).toBe('42501')
    expect(await statusOf(match.id)).toBe('finished')

    // Passou a liderança: quem pode agora é a outra pessoa.
    await call(ana.client, 'set_member_role', { p_group_id: group.id, p_user_id: caio.id, p_role: 'owner' })
    expect(await refusal(erase(ana, [match.id]))).toMatchObject({ code: '42501' })
    expect(await erase(caio, [match.id])).toBe(1)
  })

  it('partida em andamento não se apaga, e a recusa não apaga as outras da lista', async () => {
    group = await newGroup([ana, bia, caio, davi], 'Em andamento')
    const over = await played([ana, bia, caio, davi], 'B', 4)
    const live = await Table.open(group, [ana, bia, caio, davi])
    expect(await refusal(erase(ana, [over.id, live.id]))).toMatchObject({ hint: 'live_match' })
    expect(await statusOf(over.id)).toBe('finished')

    // Cancelada, já pode.
    await call(ana.client, 'cancel_match', { p_match_id: live.id })
    expect(await erase(ana, [over.id, live.id])).toBe(2)
  })

  it('partida de outro grupo fica intacta, mesmo pedida por quem lidera os dois', async () => {
    group = await newGroup([ana, bia, caio, davi], 'Este')
    const other = await newGroup([ana, bia, caio, davi], 'Aquele')
    const mine = await played([ana, bia, caio, davi], 'A', 2)
    const theirs = await played([ana, bia, caio, davi], 'A', 2, other)
    const untouched = await board(other)
    expect(await erase(ana, [mine.id, theirs.id])).toBe(1)
    expect(await board(other)).toEqual(untouched)
    expect(await statusOf(theirs.id)).toBe('finished')
  })

  it('dois celulares apagando a mesma partida: some uma vez só, sem erro', async () => {
    group = await newGroup([ana, bia, caio, davi], 'Dois celulares')
    const match = await played([ana, bia, caio, davi], 'A', 10)
    const counts = await Promise.all([erase(ana, [match.id]), erase(ana, [match.id])])
    expect(counts.map(Number).sort()).toEqual([0, 1])
    expect((await db`select count(*)::int as rows from private.erased_matches where match_id = ${match.id}`)[0].rows).toBe(1)
  })

  it('fica anotado quem apagou e qual era o resultado, fora do alcance do aplicativo', async () => {
    group = await newGroup([ana, bia, caio, davi], 'Anotado')
    const match = await Table.open(group, [ana, bia, caio, davi], { name: 'Final' })
    await match.finish('A', 8)
    await erase(ana, [match.id])
    const [note] = await db`select erased_by, result from private.erased_matches where match_id = ${match.id}`
    expect(note.erased_by).toBe(ana.id)
    expect(note.result).toMatchObject({ number: 1, name: 'Final', score_a: 12, score_b: 8, winner: 'A', seats: [ana.id, bia.id, caio.id, davi.id] })
    const { error } = await ana.client.schema('private' as never).from('erased_matches').select()
    expect(error).not.toBeNull()

    // Excluído o grupo, a anotação vai junto.
    await call(ana.client, 'delete_group', { p_group_id: group.id, p_name: 'Anotado' })
    expect(await db`select 1 from private.erased_matches where match_id = ${match.id}`).toHaveLength(0)
  })
})

describe('apagar o histórico', () => {
  it('pede o nome do grupo, leva encerradas e canceladas e poupa a que está em andamento', async () => {
    group = await newGroup([ana, bia, caio, davi, eva], 'Truco da Praça')
    await played([ana, bia, caio, davi], 'A', 5)
    await played([ana, bia, caio, davi], 'B', 6)
    const dropped = await Table.open(group, [ana, bia, caio, davi])
    await call(ana.client, 'cancel_match', { p_match_id: dropped.id })
    const live = await Table.open(group, [ana, bia, caio, davi])
    await live.act('win_hand', 'A')

    const clear = (name: string) => call(ana.client, 'erase_history', { p_group_id: group.id, p_name: name })
    expect(await refusal(clear('Truco'))).toMatchObject({ hint: 'name_mismatch' })
    expect((await board()).totals.matches).toBe(2)

    expect(await clear('  truco da praça ')).toBe(3)
    const after: Json = await board()
    expect(after.totals).toMatchObject({ matches: 0, points: 0, live: 1 })
    expect(after.players).toEqual([])
    expect(after.duos).toEqual([])

    // A que ficou segue valendo, e passa a ser a única do ranking.
    await live.finish('A', 3)
    expect((await board()).totals.matches).toBe(1)
    expect(await clear('Truco da Praça')).toBe(1)
    expect(await clear('Truco da Praça')).toBe(0)
  })
})
