import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Table, call, db, newClient, newGroup, newPlayers, refusal, type Group, type Player } from './helpers'

let people: Player[]

beforeAll(async () => {
  people = await newPlayers(8)
})
afterAll(() => db.end())

async function roleOf(group: Group, player: Player) {
  const [row] = await db`select role, left_at from public.group_members
    where group_id = ${group.id} and user_id = ${player.id}`
  return row && !row.left_at ? row.role : null
}

describe('grupos', () => {
  it('nasce com identificador único, quem criou como líder e um convite pronto', async () => {
    const [one, two] = await Promise.all([
      newGroup([people[0]], 'Truco do Zé & Cia'),
      newGroup([people[0]], 'Truco do Zé & Cia'),
    ])
    expect(one.slug).toMatch(/^truco-do-ze-cia-[a-z2-9]{4}$/)
    expect(one.slug).not.toBe(two.slug)
    expect(one.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/)
    expect(await roleOf(one, people[0])).toBe('owner')
  })

  it('recusa nome vazio ou longo demais', async () => {
    for (const name of ['', '   ', 'x', 'n'.repeat(41)]) {
      await refusal(call(people[0].client, 'create_group', { p_name: name }))
    }
  })

  it('entra por convite, digitado de qualquer jeito, e entrar de novo não duplica', async () => {
    const group = await newGroup([people[0]])
    const typed = ` ${group.code.slice(0, 4).toLowerCase()}-${group.code.slice(4).toLowerCase()} `
    expect(await call(people[1].client, 'join_group', { p_code: typed })).toMatchObject({
      slug: group.slug,
      already_member: false,
    })
    expect(await call(people[1].client, 'join_group', { p_code: group.code })).toMatchObject({ already_member: true })
    const [{ total }] = await db`select count(*)::int as total from public.group_members where group_id = ${group.id}`
    expect(total).toBe(2)
  })

  it('mostra a prévia do convite sem conta, e só o que o convite já revela', async () => {
    const group = await newGroup(people.slice(0, 3), 'Boteco do Tião')
    const preview = await call(newClient(), 'get_invite', { p_code: group.code })
    expect(preview).toMatchObject({ group: { name: 'Boteco do Tião' }, members: 3, invited_by: 'Jogador 1' })
    expect(Object.keys(preview).sort()).toEqual(['already_member', 'code', 'group', 'invited_by', 'members'])
    expect(await call(newClient(), 'get_invite', { p_code: 'AAAAAAAA' })).toBeNull()
  })

  it('trocar o convite derruba o anterior', async () => {
    const group = await newGroup(people.slice(0, 2))
    const renewed = await call(people[0].client, 'renew_invite', { p_group_id: group.id, p_valid_for_hours: 24 })
    expect((await refusal(call(people[2].client, 'join_group', { p_code: group.code }))).hint).toBe('invalid_invite')
    await call(people[2].client, 'join_group', { p_code: renewed.code })

    await db`update public.group_invites set expires_at = now() - interval '1 minute' where code = ${renewed.code}`
    expect((await refusal(call(people[3].client, 'join_group', { p_code: renewed.code }))).hint).toBe('invalid_invite')
  })

  it('gerencia participantes conforme o papel de cada um', async () => {
    const [owner, admin, member, other] = people
    const group = await newGroup([owner, admin, member, other])
    const setRole = (by: Player, who: Player, role: string) =>
      call(by.client, 'set_member_role', { p_group_id: group.id, p_user_id: who.id, p_role: role })
    const remove = (by: Player, who: Player) =>
      call(by.client, 'remove_member', { p_group_id: group.id, p_user_id: who.id })

    await setRole(owner, admin, 'admin')
    expect((await refusal(setRole(admin, member, 'admin'))).code).toBe('42501')
    expect((await refusal(remove(member, other))).code).toBe('42501')
    expect((await refusal(remove(admin, owner))).code).toBe('42501')
    await remove(admin, other)
    expect(await roleOf(group, other)).toBeNull()

    // Passar a liderança: continua existindo um único líder.
    await setRole(owner, member, 'owner')
    expect(await roleOf(group, member)).toBe('owner')
    expect(await roleOf(group, owner)).toBe('admin')
  })

  it('o líder só sai depois de escolher quem lidera no lugar', async () => {
    const [leader, member, heir, outsider] = people
    const group = await newGroup([leader, member, heir])
    const leave = (who: Player, next?: Player) =>
      call(who.client, 'leave_group', { p_group_id: group.id, ...(next ? { p_new_leader: next.id } : {}) })

    for (const next of [undefined, leader, outsider]) {
      expect((await refusal(leave(leader, next))).hint).toBe('leader_required')
    }
    expect(await roleOf(group, leader)).toBe('owner')

    await leave(leader, heir)
    expect(await roleOf(group, heir)).toBe('owner')
    expect(await roleOf(group, leader)).toBeNull()

    // Quem não lidera sai quando quiser. Sobrou só o líder: não tem para quem passar.
    await leave(member)
    expect(await roleOf(group, member)).toBeNull()
    expect((await refusal(leave(heir))).hint).toBe('last_member')
    await call(heir.client, 'delete_group', { p_group_id: group.id, p_name: 'Truco de Sexta' })
  })

  it('qualquer participante convida, e só o líder troca um código que está valendo', async () => {
    const [leader, member, guest] = people
    const group = await newGroup([leader, member])
    const { data } = await member.client.from('group_invites').select('code').eq('group_id', group.id).is('revoked_at', null).single()
    expect(data!.code).toBe(group.code)
    await call(guest.client, 'join_group', { p_code: data!.code })

    expect((await refusal(call(member.client, 'renew_invite', { p_group_id: group.id }))).code).toBe('42501')
    // Venceu: ninguém precisa esperar o líder para voltar a convidar.
    await db`update public.group_invites set expires_at = now() - interval '1 minute' where code = ${group.code}`
    const fresh = await call(member.client, 'renew_invite', { p_group_id: group.id })
    expect(await call(people[3].client, 'join_group', { p_code: fresh.code })).toMatchObject({ slug: group.slug, already_member: false })
  })

  it('não deixa sair nem remover no meio da partida', async () => {
    const group = await newGroup(people.slice(0, 5))
    const table = await Table.open(group, people.slice(1, 5), { by: people[1] })
    expect((await refusal(call(people[2].client, 'leave_group', { p_group_id: group.id }))).hint).toBe('live_match')
    expect(
      (await refusal(call(people[0].client, 'remove_member', { p_group_id: group.id, p_user_id: people[3].id }))).hint,
    ).toBe('live_match')
    await table.finish('A')
    await call(people[2].client, 'leave_group', { p_group_id: group.id })

    // Quem saiu continua no histórico do grupo.
    const board = await call(people[0].client, 'group_dashboard', { p_group_id: group.id })
    expect(board.people[people[2].id].display_name).toBe('Jogador 3')
    expect(board.players.map((row: { user_id: string }) => row.user_id)).toContain(people[2].id)
  })
})

const TABLES = [
  'groups',
  'group_members',
  'group_invites',
  'matches',
  'match_teams',
  'match_players',
  'match_events',
  'player_match_results',
  'player_statistics',
]

describe('líder do grupo', () => {
  const settings = (group: Group) => ({
    p_group_id: group.id,
    p_name: 'Nome trocado',
    p_avatar_path: null,
    p_members_can_create_matches: false,
  })

  it('só o líder mexe nas configurações: nem admin, nem quem é de fora', async () => {
    const [leader, admin, member, outsider] = people
    const group = await newGroup([leader, admin, member])
    await call(leader.client, 'set_member_role', { p_group_id: group.id, p_user_id: admin.id, p_role: 'admin' })

    for (const player of [admin, member]) {
      const attempts = await Promise.all([
        refusal(call(player.client, 'update_group', settings(group))),
        refusal(call(player.client, 'set_member_role', { p_group_id: group.id, p_user_id: leader.id, p_role: 'member' })),
        refusal(call(player.client, 'delete_group', { p_group_id: group.id, p_name: 'Truco de Sexta' })),
      ])
      for (const { code, message } of attempts) {
        expect(code).toBe('42501')
        expect(message).toBe('Só o líder do grupo pode fazer isso.')
      }
    }
    expect((await refusal(call(outsider.client, 'update_group', settings(group)))).hint).toBe('group_not_found')
    expect((await refusal(call(outsider.client, 'delete_group', { p_group_id: group.id, p_name: 'Truco de Sexta' }))).hint).toBe(
      'group_not_found',
    )

    await call(leader.client, 'update_group', settings(group))
    const { data } = await member.client.from('groups').select('name, members_can_create_matches').eq('id', group.id).single()
    expect(data).toEqual({ name: 'Nome trocado', members_can_create_matches: false })

    // As configurações acompanham a liderança.
    await call(leader.client, 'set_member_role', { p_group_id: group.id, p_user_id: member.id, p_role: 'owner' })
    expect((await refusal(call(leader.client, 'update_group', settings(group)))).code).toBe('42501')
    await call(member.client, 'update_group', { ...settings(group), p_name: 'Sob nova direção' })
  })

  it('nenhum grupo com gente fica sem líder, nem mexendo direto no banco', async () => {
    const group = await newGroup(people.slice(0, 2))
    await expect(
      db`update public.group_members set role = 'member' where group_id = ${group.id} and user_id = ${people[0].id}`,
    ).rejects.toThrow('Todo grupo precisa de um líder.')
    await expect(
      db`update public.group_members set role = 'owner' where group_id = ${group.id} and user_id = ${people[1].id}`,
    ).rejects.toThrow('group_members_single_owner_idx')
  })

  it('excluir leva junto tudo que é do grupo, e nada dos outros', async () => {
    const [group, neighbour] = await Promise.all([
      newGroup(people.slice(0, 4), 'Vai Acabar'),
      newGroup(people.slice(0, 4), 'Fica de Pé'),
    ])
    const live = await Table.open(group, people.slice(0, 4))
    await (await Table.open(neighbour, people.slice(0, 4))).finish('B', 7)
    const remove = (name: string) => call(people[0].client, 'delete_group', { p_group_id: group.id, p_name: name })

    expect((await refusal(remove('Vai Acabar'))).hint).toBe('live_match')
    await live.finish('A', 3)
    expect((await refusal(remove('Vai'))).hint).toBe('name_mismatch')
    await remove(' vai  acabar ')

    for (const name of TABLES) {
      const column = name === 'groups' ? 'id' : 'group_id'
      const [gone] = await db`select count(*)::int as total from public.${db(name)} where ${db(column)} = ${group.id}`
      const [kept] = await db`select count(*)::int as total from public.${db(name)} where ${db(column)} = ${neighbour.id}`
      expect(gone.total, name).toBe(0)
      expect(kept.total, name).toBeGreaterThan(0)
    }
    expect((await refusal(call(people[5].client, 'join_group', { p_code: group.code }))).hint).toBe('invalid_invite')
    const profile = await call(people[0].client, 'player_profile', { p_tag: people[0].login })
    expect(profile.groups.map((entry: { group: { id: string } }) => entry.group.id)).not.toContain(group.id)
  })
})

describe('isolamento entre grupos', () => {

  it('quem é de fora não lê nada, em nenhuma tabela', async () => {
    const group = await newGroup(people.slice(0, 4))
    const table = await Table.open(group, people.slice(0, 4))
    await table.finish('A')
    const outsider = people[7]

    for (const name of TABLES) {
      const inside = await people[1].client.from(name).select('*')
      expect(inside.error, name).toBeNull()
      expect(inside.data!.length, name).toBeGreaterThan(0)
      const outside = await outsider.client.from(name).select('*')
      expect(outside.data!.filter((row) => (row.group_id ?? row.id) === group.id), name).toEqual([])
      const anonymous = await newClient().from(name).select('*')
      expect(anonymous.error?.code, name).toBe('42501')
    }

    expect(await call(outsider.client, 'get_match', { p_match_id: table.id })).toBeNull()
    expect(await call(outsider.client, 'group_dashboard', { p_group_id: group.id })).toBeNull()
    expect(await call(outsider.client, 'player_profile', { p_tag: people[0].login })).toBeNull()
  })

  it('ninguém escreve direto nas tabelas', async () => {
    const group = await newGroup(people.slice(0, 4))
    const table = await Table.open(group, people.slice(0, 4))
    const { client } = people[0]
    const attempts = await Promise.all([
      client.from('matches').update({ score_a: 11 }).eq('id', table.id),
      client.from('matches').delete().eq('id', table.id),
      client.from('match_events').delete().eq('match_id', table.id),
      client.from('group_members').update({ role: 'owner' }).eq('group_id', group.id),
      client.from('group_members').insert({ group_id: group.id, user_id: people[6].id }),
      client.from('match_players').update({ side: 'B' }).eq('match_id', table.id),
    ])
    for (const { error } of attempts) expect(error?.code).toBe('42501')
  })

  it('quem saiu do grupo perde o acesso', async () => {
    const group = await newGroup(people.slice(0, 2))
    await call(people[1].client, 'leave_group', { p_group_id: group.id })
    const { data } = await people[1].client.from('groups').select('id').eq('id', group.id)
    expect(data).toEqual([])
  })
})

describe('foto do grupo', () => {
  const photo = new Blob([new Uint8Array([82, 73, 70, 70])], { type: 'image/webp' })

  it('só o líder envia, e só na pasta do próprio grupo', async () => {
    const [owner, admin, member, outsider] = people
    const group = await newGroup([owner, admin, member])
    await call(owner.client, 'set_member_role', { p_group_id: group.id, p_user_id: admin.id, p_role: 'admin' })
    const path = `groups/${group.id}/capa.webp`

    expect((await owner.client.storage.from('avatars').upload(path, photo)).error).toBeNull()
    for (const player of [admin, member, outsider]) {
      const { error } = await player.client.storage.from('avatars').upload(`groups/${group.id}/x.webp`, photo)
      expect(error).not.toBeNull()
      await player.client.storage.from('avatars').remove([path])
    }
    const [{ total }] = await db`select count(*)::int as total from storage.objects where name = ${path}`
    expect(total).toBe(1)
    expect((await owner.client.storage.from('avatars').upload('solto.webp', photo)).error).not.toBeNull()

    const update = (avatarPath: string | null) =>
      call(owner.client, 'update_group', {
        p_group_id: group.id,
        p_name: 'Novo nome',
        p_avatar_path: avatarPath,
        p_members_can_create_matches: true,
      })
    await update(path)
    await refusal(update('groups/outro/capa.webp'))

    // Grupo excluído: a foto que sobrou pode ser limpa.
    await call(owner.client, 'delete_group', { p_group_id: group.id, p_name: 'Novo nome' })
    await owner.client.storage.from('avatars').remove([path])
    const [left] = await db`select count(*)::int as total from storage.objects where name = ${path}`
    expect(left.total).toBe(0)
  })
})
