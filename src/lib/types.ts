// O que as funções do banco devolvem. As funções respondem em jsonb, então os tipos
// ficam descritos aqui, ao lado de quem os consome.

export type Side = 'A' | 'B'
/** owner: o líder, um por grupo. admin: ajuda com participantes e resultados. */
export type GroupRole = 'owner' | 'admin' | 'member'
export type MatchStatus = 'in_progress' | 'finished' | 'cancelled'
export type HandKind = 'normal' | 'eleven' | 'iron'

export type Player = {
  id: string
  tag: string
  display_name: string
  avatar: unknown
}

export type Viewer = Player & { login: string; created_at: string }

export type GroupSummary = {
  id: string
  slug: string
  name: string
  avatar_path: string | null
}

export type Member = Player & {
  role: GroupRole
  joined_at: string
  online: boolean
}

export type Group = GroupSummary & {
  created_at: string
  creator: string | null
  members_can_create_matches: boolean
  my_role: GroupRole
  members: Member[]
}

/** Só o líder mexe nas configurações, no convite e nos papéis, e só ele exclui o grupo. */
export function isLeader(role: GroupRole) {
  return role === 'owner'
}

export function isAdmin(role: GroupRole) {
  return role !== 'member'
}

export function canOpenMatch(group: Pick<Group, 'my_role' | 'members_can_create_matches'>) {
  return group.members_can_create_matches || isAdmin(group.my_role)
}

/** Resumo de uma partida em andamento, o bastante para o placar das listas. */
export type LiveMatch = {
  id: string
  group_id: string
  number: number
  name: string | null
  status: MatchStatus
  version: number
  score_a: number
  score_b: number
  winner: Side | null
  scorer_id: string
  hand_number: number
  hand_stake: number
  hand_kind: HandKind
  started_at: string
  /** Jogadores por cadeira: 0 e 2 são a dupla A, 1 e 3 a dupla B. */
  players: Player[]
}

export type MatchResult = {
  id: string
  group_id: string
  number: number
  name: string | null
  finished_at: string
  score_a: number
  score_b: number
  winner: Side
  a: string[]
  b: string[]
}

export type People = Record<string, Player>

/** Resultado com as pessoas já resolvidas, pronto para desenhar. */
export type ResultItem = Omit<MatchResult, 'a' | 'b'> & {
  a: Player[]
  b: Player[]
  group?: GroupSummary
  started_at?: string
  scorer?: string | null
}

/** Quem fez a rodada. E: empatou. */
export type Trick = Side | 'E'

export type Match = {
  id: string
  group_id: string
  number: number
  name: string | null
  status: MatchStatus
  version: number
  score_a: number
  score_b: number
  winner: Side | null
  leader_id: string
  scorer_id: string
  started_at: string
  finished_at: string | null
  cancelled_at: string | null
  hand: {
    number: number
    dealer: number
    kind: HandKind
    stake: number
    tricks: Trick[]
    raise_by: Side | null
    raise_to: number | null
    /** Só esta dupla pode aumentar agora. Nulo: qualquer uma. */
    raise_right: Side | null
    eleven_side: Side | null
    eleven_accepted: boolean
  }
  /**
   * As mãos já marcadas, em ordem. A3: três pontos para a dupla A. E: mão empatada. =: placar
   * corrigido à mão, que fecha o que veio antes. O mão e o pé saem desta lista.
   */
  hands: string[]
  options: {
    win_hand: boolean
    raise_a: boolean
    raise_b: boolean
    counter_raise: boolean
    stakes: number[]
    undo: boolean
  }
}

export type MatchEventType =
  | 'match_started'
  | 'hand_won'
  | 'hand_fixed'
  | 'hand_tied'
  | 'trick_recorded'
  | 'raise_called'
  | 'raise_accepted'
  | 'raise_declined'
  | 'stake_set'
  | 'eleven_played'
  | 'eleven_folded'
  | 'point_removed'
  | 'score_set'
  | 'dealer_set'
  | 'undone'
  | 'scorer_changed'
  | 'match_finished'
  | 'match_cancelled'
  | 'admin_score_corrected'
  | 'admin_reopened'
  | 'admin_voided'

export type MatchEvent = {
  seq: number
  type: MatchEventType
  actor_id: string | null
  side: Side | null
  points: number | null
  stake: number | null
  hand_number: number | null
  score_a: number
  score_b: number
  details: Record<string, unknown>
  undone_at: string | null
  undone_by: string | null
  created_at: string
}

export type Room = {
  match: Match
  group: GroupSummary
  my_role: GroupRole
  /** Quem marca ainda está com o aplicativo aberto, mesmo fora da sala. */
  scorer_online: boolean
  seats: string[]
  people: Record<string, Player & { active: boolean }>
  events: MatchEvent[]
}

export type RoomUpdate = { match: Match; events: MatchEvent[] }

export type PlayerStats = {
  user_id: string
  matches: number
  wins: number
  losses: number
  points: number
  points_against: number
  win_rate: number
  best_win_streak: number
  worst_loss_streak: number
  current_streak: number
  form: ('V' | 'D')[]
  /** Últimas dez partidas. */
  recent_matches: number
  recent_wins: number
  /** Partidas em que quem perdeu fez nove ou mais. */
  close_matches: number
  close_wins: number
  /** Parceiros diferentes e o aproveitamento médio entre eles, de 0 a 1. */
  partners: number
  partner_rate: number
  /** Trucos (e aumentos) pedidos pela dupla, e quantos fizeram a outra correr. */
  raises: number
  raises_won: number
  /** Trucos que a dupla recebeu, e em quantos não correu. */
  raises_faced: number
  raises_held: number
}

export type DuoStats = {
  duo_key: string
  players: string[]
  matches: number
  wins: number
  losses: number
  points: number
  win_rate: number
}

export type GroupDashboard = {
  totals: { matches: number; points: number; avg_duration_seconds: number | null; live: number }
  players: PlayerStats[]
  duos: DuoStats[]
  daily: { day: string; matches: number }[]
  results: MatchResult[]
  people: People
}

export type PlayerProfile = {
  player: Player & { created_at: string }
  overall: PlayerStats | null
  groups: { group: GroupSummary; active: boolean; stats: PlayerStats | null }[]
  /** Com quem jogou e contra quem, em cada grupo. As vitórias são do dono do perfil. */
  others: { group_id: string; user_id: string; together: number; together_wins: number; against: number; against_wins: number }[]
  /** Retrospecto entre quem consulta e o jogador. As vitórias são de quem consulta. */
  versus: { against: { matches: number; wins: number }; together: { matches: number; wins: number } } | null
  results: MatchResult[]
  people: People
}
