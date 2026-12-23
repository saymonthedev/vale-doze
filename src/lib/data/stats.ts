import 'server-only'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { GroupDashboard, MatchResult, People, PlayerProfile, ResultItem } from '@/lib/types'

export const getProfile = cache(async (tag: string): Promise<PlayerProfile | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('player_profile', { p_tag: tag })
  if (error) throw error
  return data as unknown as PlayerProfile | null
})

export type DashboardFilters = { from?: string; to?: string; player?: string; duo?: string; last?: number }

export async function getDashboard(groupId: string, { from, to, player, duo, last }: DashboardFilters = {}): Promise<GroupDashboard | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('group_dashboard', {
    p_group_id: groupId,
    p_from: from,
    p_to: to,
    p_player: player,
    p_duo: duo,
    p_last: last,
  })
  if (error) throw error
  return data as unknown as GroupDashboard | null
}

/** Troca os ids das duplas pelas pessoas, no formato que as listas desenham. */
export function withPeople(results: MatchResult[], people: People): ResultItem[] {
  return results.map((result) => ({
    ...result,
    a: result.a.map((id) => people[id]).filter(Boolean),
    b: result.b.map((id) => people[id]).filter(Boolean),
  }))
}
