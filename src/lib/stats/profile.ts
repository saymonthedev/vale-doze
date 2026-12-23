import type { MatchResult, PlayerProfile, PlayerStats } from '@/lib/types'

type Other = PlayerProfile['others'][number]
/** O retrospecto com uma pessoa: como dupla e como adversário. */
export type Companion = Omit<Other, 'group_id'>

/** Um grupo só, ou a soma de todos. */
export function companions(others: Other[], groupId: string | null): Companion[] {
  const people = new Map<string, Companion>()
  for (const { group_id, ...other } of others) {
    if (groupId && group_id !== groupId) continue
    const known = people.get(other.user_id)
    if (!known) people.set(other.user_id, { ...other })
    else for (const key of ['together', 'together_wins', 'against', 'against_wins'] as const) known[key] += other[key]
  }
  return [...people.values()]
}

/** Parceiros, começando por quem mais venceu junto. */
export function bestPartners(list: Companion[]) {
  return list
    .filter(({ together }) => together > 0)
    .sort((a, b) => b.together_wins - a.together_wins || a.together - b.together)
}

/** Freguês: de quem a pessoa mais ganha. Carrasco: para quem ela mais perde. Conta o saldo entre os dois. */
export function findRivals(list: Companion[]) {
  const balance = ({ against, against_wins }: Companion) => 2 * against_wins - against
  const ranked = list.filter((rival) => balance(rival) !== 0).sort((a, b) => balance(b) - balance(a) || b.against - a.against)
  const first = ranked.at(0)
  const last = ranked.at(-1)
  return {
    customer: first && balance(first) > 0 ? first : null,
    nemesis: last && balance(last) < 0 ? last : null,
  }
}

export type BalanceStep = { result: MatchResult | null; won: boolean; balance: number }

/**
 * Vitórias menos derrotas depois de cada partida, da mais antiga para a mais nova. O perfil
 * traz só as partidas recentes: a linha parte do saldo que a pessoa já tinha antes delas.
 */
export function balanceSteps(results: MatchResult[], player: string, stats: PlayerStats): BalanceStep[] {
  const matches = results.toReversed().map((result) => ({ result, won: (result.winner === 'A' ? result.a : result.b).includes(player) }))
  let balance = stats.wins - stats.losses - matches.reduce((sum, { won }) => sum + (won ? 1 : -1), 0)
  return [{ result: null, won: true, balance }, ...matches.map(({ result, won }) => ({ result, won, balance: (balance += won ? 1 : -1) }))]
}
