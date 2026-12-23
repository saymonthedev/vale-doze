import { afterAll, describe, expect, it } from 'vitest'
import { PASSWORD, call, db, newClient, newGroup, newPlayer, randomLogin, refusal, signUp } from './helpers'

afterAll(() => db.end())

describe('cadastro', () => {
  it('cria a conta com login e senha, e o perfil nasce junto', async () => {
    const login = randomLogin()
    const created = await signUp({ login: ` @${login.toUpperCase()} `, password: PASSWORD })
    expect(created).toMatchObject({ status: 201, body: { login } })

    const client = newClient()
    const { data, error } = await client.auth.signInWithPassword({
      email: `${login}@jogadores.valedoze.invalid`,
      password: PASSWORD,
    })
    expect(error).toBeNull()

    const { data: profile } = await client.from('profiles').select().eq('id', data.user!.id).single()
    expect(profile).toMatchObject({ tag: login, display_name: login, avatar: null })
    expect(data.user!.user_metadata).not.toHaveProperty('ticket')
  })

  it('guarda só o hash da senha', async () => {
    const player = await newPlayer()
    const [row] = await db`select encrypted_password as hash from auth.users where id = ${player.id}`
    expect(row.hash).toMatch(/^\$2[aby]\$/)
    expect(row.hash).not.toContain(PASSWORD)
  })

  it('recusa login repetido, mesmo em duas tentativas ao mesmo tempo', async () => {
    const login = randomLogin()
    const attempts = await Promise.all([1, 2, 3].map(() => signUp({ login, password: PASSWORD })))
    expect(attempts.map((attempt) => attempt.status).sort()).not.toEqual([201, 201, 201])
    expect(attempts.filter((attempt) => attempt.status === 201)).toHaveLength(1)
    const [{ total }] = await db`select count(*)::int as total from public.profiles where display_name = ${login}`
    expect(total).toBe(1)

    const later = await signUp({ login, password: PASSWORD })
    expect(later).toMatchObject({ status: 409, body: { error: { code: 'login_taken' } } })
    expect(await call(newClient(), 'login_available', { p_login: login })).toBe(false)
  })

  it.each([
    ['login curto', { login: 'ab', password: PASSWORD }, 'invalid_login'],
    ['login com espaço', { login: 'zé do truco', password: PASSWORD }, 'invalid_login'],
    ['senha curta', { login: randomLogin(), password: '1234567' }, 'weak_password'],
    ['senha igual ao login', { login: 'truqueiro_mor', password: 'Truqueiro_Mor' }, 'weak_password'],
    ['senha enorme', { login: randomLogin(), password: 'x'.repeat(73) }, 'weak_password'],
    ['sem dados', null, 'invalid_request'],
  ])('recusa %s', async (_, body, code) => {
    const { status, body: answer } = await signUp(body)
    expect(status).toBe(400)
    expect(answer.error.code).toBe(code)
  })

  it('limita cadastros em massa da mesma rede, sem afetar as outras', async () => {
    const address = `rede-${randomLogin()}`
    const login = randomLogin()
    expect((await signUp({ login, password: PASSWORD }, address)).status).toBe(201)
    await db`insert into private.signup_tickets (login, ip_hash)
      select 'lote', ip_hash from private.signup_tickets, generate_series(1, 59) where login = ${login}`

    const blocked = await signUp({ login: randomLogin(), password: PASSWORD }, address)
    expect(blocked).toMatchObject({ status: 429, body: { error: { code: 'rate_limited' } } })
    expect((await signUp({ login: randomLogin(), password: PASSWORD })).status).toBe(201)
    const [{ ip_hash }] = await db`select ip_hash from private.signup_tickets where login = ${login}`
    expect(ip_hash).toMatch(/^[0-9a-f]{64}$/)
  })

  it('não deixa criar conta por fora do aplicativo', async () => {
    const client = newClient()
    const outside = await client.auth.signUp({ email: `${randomLogin()}@jogadores.valedoze.invalid`, password: PASSWORD })
    expect(outside.error).not.toBeNull()
    const anyEmail = await client.auth.signUp({ email: `${randomLogin()}@example.com`, password: PASSWORD })
    expect(anyEmail.error).not.toBeNull()
    expect((await refusal(call(client, 'begin_signup', { p_login: randomLogin(), p_ip_hash: 'x' }))).code).toBe('42501')
  })

  it('não deixa trocar o endereço interno, que é a chave de login', async () => {
    const player = await newPlayer()
    const { error } = await player.client.auth.updateUser({ email: 'outra@example.com' })
    expect(error).not.toBeNull()
  })

  it('recusa senha errada', async () => {
    const player = await newPlayer()
    const { error } = await newClient().auth.signInWithPassword({
      email: `${player.login}@jogadores.valedoze.invalid`,
      password: 'errada-errada',
    })
    expect(error?.code).toBe('invalid_credentials')
  })
})

describe('perfil', () => {
  it('troca apelido, tag e avatar', async () => {
    const player = await newPlayer()
    const tag = randomLogin('t')
    const saved = await call(player.client, 'update_profile', {
      p_display_name: '  Zé   do Zap ',
      p_tag: `@${tag.toUpperCase()}`,
      p_avatar: { hat: 'palha', mouth: 'bigode' },
    })
    expect(saved).toMatchObject({ display_name: 'Zé do Zap', tag, avatar: { hat: 'palha', mouth: 'bigode' } })
    // O login continua o mesmo.
    const { error } = await newClient().auth.signInWithPassword({
      email: `${player.login}@jogadores.valedoze.invalid`,
      password: PASSWORD,
    })
    expect(error).toBeNull()
  })

  it('não aceita tag de outra pessoa nem reservada', async () => {
    const [one, two] = await Promise.all([newPlayer(), newPlayer()])
    const edit = (tag: string) =>
      call(two.client, 'update_profile', { p_display_name: 'Dois', p_tag: tag, p_avatar: null })
    expect((await refusal(edit(one.login))).hint).toBe('tag_taken')
    expect((await refusal(edit('admin'))).hint).toBe('tag_taken')
    expect((await refusal(edit('com espaço'))).hint).toBe('invalid_tag')
    expect(await call(two.client, 'tag_available', { p_tag: one.login })).toBe(false)
    expect(await call(two.client, 'tag_available', { p_tag: two.login })).toBe(true)
  })

  it('dá dígitos à tag quando o login novo bate com a tag de alguém', async () => {
    const player = await newPlayer()
    const wanted = randomLogin('w')
    await call(player.client, 'update_profile', { p_display_name: 'Um', p_tag: wanted, p_avatar: null })
    expect((await signUp({ login: wanted, password: PASSWORD })).status).toBe(201)
    const [row] = await db`select tag from public.profiles where display_name = ${wanted}`
    expect(row.tag).toMatch(/^w_[0-9a-f]{14}\d{4}$/)
  })

  it('recusa avatar malformado', async () => {
    const player = await newPlayer()
    for (const avatar of [{ hat: '<script>' }, { hat: 1 }, ['palha'], 'palha', {}]) {
      const error = await refusal(
        call(player.client, 'update_profile', { p_display_name: 'Um', p_tag: player.login, p_avatar: avatar }),
      )
      expect(error.hint).toBe('invalid_avatar')
    }
  })

  it('só mostra perfis de quem divide grupo, e ninguém edita direto na tabela', async () => {
    const [one, friend, stranger] = await Promise.all([newPlayer(), newPlayer(), newPlayer()])
    await newGroup([one, friend])

    const { data: seen } = await one.client.from('profiles').select('id')
    expect(new Set(seen!.map((row) => row.id))).toEqual(new Set([one.id, friend.id]))
    const { data: hidden } = await one.client.from('profiles').select('id').eq('id', stranger.id)
    expect(hidden).toEqual([])

    const edit = await one.client.from('profiles').update({ display_name: 'Hackeado' }).eq('id', friend.id)
    expect(edit.error?.code).toBe('42501')
    const { error } = await newClient().from('profiles').select('id')
    expect(error?.code).toBe('42501')
  })
})
