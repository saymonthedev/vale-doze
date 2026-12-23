import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import postgres from 'postgres'

// Valores padrão do Supabase local, iguais em qualquer máquina.
export const SUPABASE_URL = process.env.SUPABASE_TEST_URL ?? 'http://127.0.0.1:54321'
export const PUBLISHABLE_KEY =
  process.env.SUPABASE_TEST_PUBLISHABLE_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'

if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(SUPABASE_URL)) {
  throw new Error('Os testes criam e alteram dados. Rode apenas contra o Supabase local.')
}

// Acesso direto ao banco, só para preparar cenários que levariam horas (inatividade, datas).
export const db = postgres('postgresql://postgres:postgres@127.0.0.1:54322/postgres', { max: 2 })

export const PASSWORD = 'segredo-de-teste'

export type Side = 'A' | 'B'
export type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export function newClient() {
  return createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export function randomLogin(prefix = 'j') {
  return `${prefix}_${randomUUID().replaceAll('-', '').slice(0, 14)}`
}

export async function signUp(body: unknown, address: string = randomUUID()) {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/cadastro`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: PUBLISHABLE_KEY, 'x-forwarded-for': address },
    body: JSON.stringify(body),
  })
  return { status: response.status, body: (await response.json()) as Json }
}

export type Player = { id: string; login: string; client: SupabaseClient }

export async function newPlayer(displayName?: string): Promise<Player> {
  const login = randomLogin()
  const created = await signUp({ login, password: PASSWORD })
  if (created.status !== 201) throw new Error(`Cadastro falhou: ${JSON.stringify(created.body)}`)

  const client = newClient()
  const { data, error } = await client.auth.signInWithPassword({
    email: `${login}@jogadores.valedoze.invalid`,
    password: PASSWORD,
  })
  if (error) throw error
  if (displayName) await call(client, 'update_profile', { p_display_name: displayName, p_tag: login, p_avatar: null })
  return { id: data.user.id, login, client }
}

export async function newPlayers(count: number) {
  return Promise.all(Array.from({ length: count }, (_, index) => newPlayer(`Jogador ${index + 1}`)))
}

/** Chama uma função do banco e devolve o resultado, ou lança o erro dela. */
export async function call(client: SupabaseClient, name: string, args: Json = {}): Promise<Json> {
  const { data, error } = await client.rpc(name, args)
  if (error) throw Object.assign(new Error(error.message), { hint: error.hint, code: error.code })
  return data as Json
}

/** Espera que a chamada falhe e devolve o erro, para conferir o motivo. */
export async function refusal(promise: Promise<unknown>): Promise<{ message: string; hint?: string; code?: string }> {
  try {
    await promise
  } catch (error) {
    return error as { message: string; hint?: string; code?: string }
  }
  throw new Error('Era para ter sido recusado, mas passou.')
}

export type Group = { id: string; slug: string; code: string; owner: Player; members: Player[] }

export async function newGroup(members: Player[], name = 'Truco de Sexta'): Promise<Group> {
  const [owner, ...others] = members
  const { id, slug } = await call(owner.client, 'create_group', { p_name: name })
  const { data } = await owner.client
    .from('group_invites')
    .select('code')
    .eq('group_id', id)
    .is('revoked_at', null)
    .single()
  const code = data!.code as string
  for (const member of others) await call(member.client, 'join_group', { p_code: code })
  return { id, slug, code, owner, members }
}

/** Uma partida com placar. Guarda a versão que viu, como o aplicativo faz. */
export class Table {
  state!: Json
  events: Json[] = []

  constructor(
    readonly id: string,
    readonly group: Group,
    readonly seats: Player[],
    public scorer: Player,
  ) {}

  static async open(group: Group, seats: Player[], options: { by?: Player; dealer?: number; name?: string } = {}) {
    const by = options.by ?? seats[0]
    const { id } = await call(by.client, 'create_match', {
      p_group_id: group.id,
      p_seats: seats.map((player) => player.id),
      p_name: options.name ?? null,
      p_dealer: options.dealer ?? 0,
    })
    const table = new Table(id, group, seats, by)
    await table.refresh()
    return table
  }

  async refresh() {
    const room = await call(this.scorer.client, 'get_match', { p_match_id: this.id })
    this.state = room.match
    this.events = room.events
    return room
  }

  async act(action: string, side: Side | null = null, value: number | null = null, scores?: [number, number], hand?: number) {
    const result = await call(this.scorer.client, 'match_action', {
      p_match_id: this.id,
      p_version: this.state.version,
      p_action: action,
      p_side: side,
      p_value: value,
      p_score_a: scores?.[0] ?? null,
      p_score_b: scores?.[1] ?? null,
      p_hand: hand ?? null,
    })
    this.state = result.match
    return result
  }

  /** Toques seguidos na mesma dupla, como quem soma de 1 em 1. */
  async taps(side: Side, count: number) {
    await this.act('win_hand', side)
    for (let value = 2; value <= count; value++) await this.act('fix_hand', side, value)
  }

  /** Leva o placar até o ponto de partida do cenário. */
  async startAt(a: number, b: number) {
    if (a || b) await this.act('set_score', null, null, [a, b])
    return this
  }

  get score(): [number, number] {
    return [this.state.score_a, this.state.score_b]
  }

  /** As mãos já marcadas: A3 é uma mão de 3 da dupla A, E é um empate. */
  get hands(): string[] {
    return this.state.hands
  }

  /** Cadeira do pé (quem dá as cartas). */
  get dealer(): number {
    return this.state.hand.dealer
  }

  async finish(winner: Side, loserScore = 0) {
    await this.act('set_score', null, null, winner === 'A' ? [11, loserScore] : [loserScore, 11])
    await this.act('win_hand', winner)
    return this
  }
}
