import { duoNames, shortName } from '@/lib/format'
import type { Match, Member, Player, Room, Side } from '@/lib/types'

export type Seated = Player & { seat: number; side: Side }

export type Table = {
  seats: Seated[]
  side: (side: Side) => Seated[]
  /** "Zé Bigode e Cida" */
  duo: (side: Side) => string
  person: (id: string | null) => Player
}

const UNKNOWN: Player = { id: '', tag: '', display_name: 'Alguém do grupo', avatar: null }

/** Quem é quem na partida. Quem marca ou assiste pode não estar jogando. */
export function readTable(room: Pick<Room, 'seats' | 'people'>, members: Member[]): Table {
  const byId = new Map<string, Player>([...members.map((member) => [member.id, member] as const), ...Object.entries(room.people)])
  const person = (id: string | null) => (id && byId.get(id)) || UNKNOWN
  const seats = room.seats.map((id, seat): Seated => ({ ...person(id), id, seat, side: seat % 2 === 0 ? 'A' : 'B' }))
  const side = (wanted: Side) => seats.filter((player) => player.side === wanted)
  return { seats, side, duo: (wanted) => duoNames(side(wanted), true), person }
}

/** O pé dá as cartas e joga por último. O mão, à direita dele, começa. */
export function roleOf(dealer: number, seat: number) {
  if (dealer === seat) return 'Pé' as const
  if ((dealer + 1) % 4 === seat) return 'Mão' as const
  return null
}

export const leadName = (dealer: number, table: Table) => shortName(table.seats[(dealer + 1) % 4].display_name)

export function leaderText(match: Match, table: Table) {
  const gap = Math.abs(match.score_a - match.score_b)
  if (gap === 0) return match.score_a === 0 ? 'Partida começando' : `Tudo igual em ${match.score_a}`
  const side = match.score_a > match.score_b ? 'A' : 'B'
  return `${table.duo(side)} na frente por ${gap}`
}
