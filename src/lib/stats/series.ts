import { OTHERS } from '@/components/charts/palette'
import { dayOf, shortName } from '@/lib/format'
import type { GroupDashboard, MatchResult, Player, PlayerStats } from '@/lib/types'

// Prepara os números dos gráficos. Tudo sai das partidas encerradas que o banco devolveu.

const DAY_MS = 86_400_000
const noon = (day: string) => Date.parse(`${day}T12:00:00-03:00`)

export type Bucket = { from: string; to: string; matches: number }

/** Partidas por dia, semana ou mês, conforme o tamanho do período. Os vazios contam como zero. */
export function matchesOverTime(daily: GroupDashboard['daily'], today: string): { unit: 'dia' | 'semana' | 'mês'; buckets: Bucket[] } {
  if (daily.length === 0) return { unit: 'dia', buckets: [] }
  const first = daily[0].day
  const span = Math.round((noon(today) - noon(first)) / DAY_MS) + 1
  const unit = span <= 21 ? 'dia' : span <= 150 ? 'semana' : 'mês'
  const count = new Map(daily.map(({ day, matches }) => [day, matches]))

  const buckets: Bucket[] = []
  // Com um dia só, alguns vazios em volta mostram que é um dia no meio de outros.
  const start = unit === 'dia' ? dayOf(noon(today) - (Math.max(span, 7) - 1) * DAY_MS) : first
  for (let day = start; day <= today; day = dayOf(noon(day) + DAY_MS)) {
    const last = buckets.at(-1)
    const fresh =
      !last ||
      unit === 'dia' ||
      (unit === 'semana' && new Date(noon(day)).getUTCDay() === 1) ||
      (unit === 'mês' && day.endsWith('-01'))
    if (fresh) buckets.push({ from: day, to: day, matches: count.get(day) ?? 0 })
    else {
      last.to = day
      last.matches += count.get(day) ?? 0
    }
  }
  return { unit, buckets }
}

export type Race = {
  /** Uma posição por partida, da mais antiga para a mais nova. A primeira é a largada. */
  steps: { day: string | null; label: string }[]
  runners: { id: string; wins: number[] }[]
}

/** Vitórias acumuladas de cada jogador, partida a partida. */
export function winsRace(players: PlayerStats[], results: MatchResult[]): Race {
  const matches = results.toReversed()
  const seen = new Map<string, number>()
  const winners = matches.map((match) => (match.winner === 'A' ? match.a : match.b))
  winners.flat().forEach((id) => seen.set(id, (seen.get(id) ?? 0) + 1))
  return {
    steps: [{ day: null, label: 'Largada' }, ...matches.map((match) => ({ day: dayOf(match.finished_at), label: match.name ?? `Partida ${match.number}` }))],
    runners: players.map(({ user_id, wins }) => {
      // Em grupo muito antigo, as primeiras partidas não vêm na lista: a linha já parte delas.
      let total = wins - (seen.get(user_id) ?? 0)
      return { id: user_id, wins: [total, ...winners.map((ids) => (total += ids.includes(user_id) ? 1 : 0))] }
    }),
  }
}

/** Quantas partidas terminaram 12 a 0, 12 a 1, até 12 a 11. */
export function losingScores(results: Pick<MatchResult, 'score_a' | 'score_b'>[]) {
  const counts = Array.from({ length: 12 }, () => 0)
  for (const { score_a, score_b } of results) counts[Math.min(score_a, score_b, 11)]++
  return counts
}

/**
 * Cor de cada pessoa. Os `regulars`, os primeiros do grupo sem filtro nenhum, têm cor fixa:
 * filtrar ou trocar de posição não muda a de ninguém. Quem só aparece por causa do filtro
 * fica com uma das que sobraram.
 */
export function assignColors(ids: string[], regulars: string[], colors: readonly string[]) {
  const fixed = new Map([...regulars].sort().map((id, index) => [id, colors[index]]))
  const free = colors.filter((color) => !ids.some((id) => fixed.get(id) === color))
  const newcomers = ids.filter((id) => !fixed.get(id)).sort()
  return new Map(ids.map((id) => [id, fixed.get(id) ?? free[newcomers.indexOf(id)]]))
}

/** Pessoa nula: a fatia que junta os demais. */
export type Slice = { player: Player | null; label: string; wins: number; color: string }

/** As fatias de quem tem cor no gráfico de evolução, na mesma cor, e o resto junto. */
export function winSlices(rows: { player: Player; wins: number; color: string | null }[]): Slice[] {
  const winners = rows.filter(({ wins }) => wins > 0)
  const rest = winners.filter(({ color }) => !color)
  const others = rest.reduce((sum, { wins }) => sum + wins, 0)
  return [
    ...winners.filter(({ color }) => color).map(({ player, wins, color }) => ({ player, label: shortName(player.display_name), wins, color: color! })),
    ...(others > 0 ? [{ player: null, label: rest.length === 1 ? shortName(rest[0].player.display_name) : `Outros ${rest.length}`, wins: others, color: OTHERS }] : []),
  ]
}
