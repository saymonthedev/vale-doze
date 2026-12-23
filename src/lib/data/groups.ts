import 'server-only'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { Group, LiveMatch, Player, ResultItem, Side } from '@/lib/types'
import { getViewer } from './viewer'

// Mais folgado que o batimento do aplicativo (30 s), para um atraso não apagar a luz.
const ONLINE_WINDOW_MS = 90_000

const PLAYER = 'id, tag, display_name, avatar'

/** Os grupos de quem está navegando, com participantes e quem está online agora. */
export const getMyGroups = cache(async (): Promise<Group[]> => {
  const supabase = await createClient()
  // As duas consultas vão juntas: quase toda tela espera por esta lista antes de pedir o resto.
  const [viewer, { data, error }] = await Promise.all([
    getViewer(),
    supabase
      .from('groups')
      .select(
        `id, slug, name, avatar_path, created_at, creator:profiles!created_by(display_name),
         group_members!inner(role, joined_at, left_at, profiles!inner(${PLAYER}, user_presence(online, last_seen_at)))`,
      )
      .is('group_members.left_at', null)
      .order('name'),
  ])
  if (error) throw error

  const now = Date.now()
  return data.map(({ group_members, creator, ...group }) => {
    const members = group_members
      .map(({ role, joined_at, profiles: { user_presence, ...player } }) => ({
        ...(player as Player),
        role,
        joined_at,
        online: Boolean(user_presence?.online && now - Date.parse(user_presence.last_seen_at) < ONLINE_WINDOW_MS),
      }))
      .sort((a, b) => a.display_name.localeCompare(b.display_name, 'pt-BR'))
    return { ...group, members, creator: creator?.display_name ?? null, my_role: members.find((member) => member.id === viewer.id)?.role ?? 'member' }
  })
})

export const getGroup = cache(async (slug: string) => {
  return (await getMyGroups()).find((group) => group.slug === slug) ?? null
})

/** Partidas em andamento nos grupos de quem está navegando. */
export const getLiveMatches = cache(async (): Promise<LiveMatch[]> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('matches')
    .select(
      `id, group_id, number, name, status, version, score_a, score_b, winner, scorer_id,
       hand_number, hand_stake, hand_kind, started_at, match_players(seat, profiles(${PLAYER}))`,
    )
    .eq('status', 'in_progress')
    .order('started_at', { ascending: false })
  if (error) throw error
  return data.map(({ match_players, ...match }) => ({
    ...match,
    players: match_players.sort((a, b) => a.seat - b.seat).map(({ profiles }) => profiles as Player),
  }))
})

export type ResultsPage = { items: ResultItem[]; total: number }

/** Partidas encerradas, da mais nova para a mais antiga. */
export async function getResults({ groupId, player, limit }: { groupId?: string; player?: string; limit: number }): Promise<ResultsPage> {
  const supabase = await createClient()
  let query = supabase
    .from('matches')
    .select(
      `id, group_id, number, name, started_at, finished_at, score_a, score_b, winner,
       groups!inner(id, slug, name, avatar_path), marker:profiles!scorer_id(display_name),
       match_players(seat, side, profiles(${PLAYER}))${player ? ', participou:match_players!inner(user_id)' : ''}`,
      { count: 'exact' },
    )
    .eq('status', 'finished')
    .order('finished_at', { ascending: false })
    .limit(limit)
  if (groupId) query = query.eq('group_id', groupId)
  if (player) query = query.eq('participou.user_id', player)

  const { data, error, count } = await query
  if (error) throw error

  const rows = data as unknown as (Omit<ResultItem, 'a' | 'b' | 'group' | 'scorer'> & {
    groups: ResultItem['group']
    marker: Pick<Player, 'display_name'> | null
    match_players: { seat: number; side: Side; profiles: Player }[]
  })[]
  return {
    total: count ?? 0,
    items: rows.map(({ groups, marker, match_players, ...match }) => {
      const seated = match_players.sort((a, b) => a.seat - b.seat)
      return {
        ...match,
        group: groups,
        scorer: marker?.display_name ?? null,
        a: seated.filter(({ side }) => side === 'A').map(({ profiles }) => profiles),
        b: seated.filter(({ side }) => side === 'B').map(({ profiles }) => profiles),
      }
    }),
  }
}

/** Quantas partidas encerradas o grupo tem. */
export async function countResults(groupId: string) {
  const supabase = await createClient()
  const { count, error } = await supabase.from('matches').select('id', { count: 'exact', head: true }).eq('group_id', groupId).eq('status', 'finished')
  if (error) throw error
  return count ?? 0
}

/** O convite em vigor. Nulo quando venceu e ninguém criou outro. */
export async function getInviteCode(groupId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('group_invites')
    .select('code, expires_at')
    .eq('group_id', groupId)
    .is('revoked_at', null)
    .maybeSingle()
  if (error) throw error
  if (!data || (data.expires_at && Date.parse(data.expires_at) <= Date.now())) return null
  return data.code
}
