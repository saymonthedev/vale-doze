import type { HandKind, Match, Side, Trick } from '@/lib/types'

// As regras de pontuação, do lado de cá. Quem decide é o banco (match_action); isto existe
// para o placar virar no instante do toque, sem esperar a rede. As duas versões são
// comparadas, jogada a jogada, em tests/backend/prediction.test.ts.

export type Action =
  | { type: 'win_hand' | 'remove_point' | 'call_raise'; side: Side }
  /** A mão desta posição foi de outra dupla, valeu outra coisa ou empatou. */
  | { type: 'fix_hand'; hand: number; side: Side | null; value: number }
  | { type: 'drop_hand'; hand: number }
  | { type: 'trick'; side: Side | null }
  | { type: 'tie_hand' | 'accept_raise' | 'counter_raise' | 'fold_raise' | 'play_eleven' | 'fold_eleven' | 'undo' }
  | { type: 'set_stake'; value: number }
  | { type: 'set_dealer'; seat: number }
  | { type: 'set_score'; a: number; b: number }

export const TARGET = 12
export const STAKES = [1, 3, 6, 9, 12] as const

export const otherSide = (side: Side): Side => (side === 'A' ? 'B' : 'A')
export const nextStake = (stake: number) => (stake === 1 ? 3 : stake === 3 ? 6 : stake === 6 ? 9 : stake === 9 ? 12 : null)

/** Como se grita o pedido na mesa. */
export function stakeName(stake: number) {
  return { 3: 'truco', 6: 'seis', 9: 'nove', 12: 'doze' }[stake] ?? String(stake)
}

export function scoreOf(match: Match, side: Side) {
  return side === 'A' ? match.score_a : match.score_b
}

/** Uma mão já marcada. A posição conta a partir de 1, como no banco. */
export type Hand = { position: number; side: Side | null; points: number }

const handText = (side: Side | null, points: number) => (side ? `${side}${points}` : 'E')

export function readHand(hands: string[], position: number): Hand {
  const text = hands[position - 1]
  const side = text[0] === 'A' || text[0] === 'B' ? text[0] : null
  return { position, side, points: side ? Number(text.slice(1)) : 0 }
}

/**
 * Quantas mãos cabem em uma marcação. Uma mão vale 1, 3, 6, 9 ou 12, então 3 toques seguidos
 * são um truco, e 2 são duas mãos: a de agora e a que alguém esqueceu de marcar.
 */
export function handsIn(points: number) {
  if (points < 1) return 1
  return points < 3 ? points : 1 + (points % 3)
}

export function countHands(hands: string[]) {
  return hands.reduce((sum, text, index) => (text === '=' ? sum : sum + handsIn(readHand(hands, index + 1).points)), 0)
}

/** Dá para mexer nesta mão? Um placar corrigido à mão fecha o que veio antes dele. */
export function isFixable(hands: string[], position: number) {
  return position >= 1 && position <= hands.length && !hands.slice(position - 1).includes('=')
}

/** A mão mais recente que ainda dá para corrigir: de uma dupla ou de qualquer uma. */
export function lastHand(hands: string[], side?: Side): Hand | null {
  for (let position = hands.length; isFixable(hands, position); position--) {
    const hand = readHand(hands, position)
    if (!side || hand.side === side) return hand
  }
  return null
}

/** O mão sai jogando: é quem está à direita do pé. */
export function leadSeat(match: Match) {
  return (match.hand.dealer + 1) % 4
}

/** Vencedor da mão pelas rodadas. E: ninguém. Nulo: falta jogar. */
export function handOutcome([first, second, third]: Trick[]): Trick | null {
  if (!second) return null
  if (first === 'E') return second !== 'E' ? second : (third ?? null)
  if (second === 'E' || second === first) return first
  return third === 'E' ? first : (third ?? null)
}

function kindFor(a: number, b: number): HandKind {
  return a === 11 && b === 11 ? 'iron' : a === 11 || b === 11 ? 'eleven' : 'normal'
}

function isStakeReachable(a: number, b: number, stake: number) {
  if (stake === 1) return true
  return [
    [a, b],
    [b, a],
  ].some(
    ([caller, other]) =>
      caller + 1 < TARGET && (stake < 6 || other + 3 < TARGET) && (stake < 9 || caller + 6 < TARGET) && (stake < 12 || other + 9 < TARGET),
  )
}

/** Recalcula o que as regras permitem a partir do estado da mão. */
function withOptions(match: Match): Match {
  const { hand, status } = match
  const live = status === 'in_progress'
  const canRaise = (side: Side) =>
    live &&
    hand.kind === 'normal' &&
    hand.raise_to === null &&
    hand.stake < TARGET &&
    (hand.raise_right === null || hand.raise_right === side) &&
    scoreOf(match, side) + hand.stake < TARGET
  return {
    ...match,
    hand: { ...hand, eleven_side: hand.kind === 'eleven' ? (match.score_a === 11 ? 'A' : 'B') : null },
    options: {
      win_hand: live && hand.raise_to === null,
      raise_a: canRaise('A'),
      raise_b: canRaise('B'),
      counter_raise:
        live && hand.raise_to !== null && hand.raise_to < TARGET && scoreOf(match, otherSide(hand.raise_by!)) + hand.raise_to < TARGET,
      stakes:
        live && hand.kind === 'normal' && hand.raise_to === null
          ? STAKES.filter((stake) => isStakeReachable(match.score_a, match.score_b, stake))
          : [],
      undo: live,
    },
  }
}

function withScore(match: Match, side: Side, score: number): Match {
  return side === 'A' ? { ...match, score_a: score } : { ...match, score_b: score }
}

function freshHand(match: Match): Match {
  return {
    ...match,
    hand: {
      ...match.hand,
      kind: kindFor(match.score_a, match.score_b),
      stake: 1,
      tricks: [],
      raise_by: null,
      raise_to: null,
      raise_right: null,
      eleven_accepted: false,
    },
  }
}

/** Troca a lista de mãos. O número da mão, o mão e o pé acompanham. */
function withHands(match: Match, hands: string[]): Match {
  const number = 1 + countHands(hands)
  const dealer = (((match.hand.dealer + number - match.hand.number) % 4) + 4) % 4
  return { ...match, hands, hand: { ...match.hand, number, dealer } }
}

/** Credita os pontos e já abre a próxima mão. */
function closeHand(match: Match, side: Side | null, points: number): Match {
  const scored = side ? withScore(match, side, Math.min(TARGET, scoreOf(match, side) + points)) : match
  return freshHand(withHands(scored, [...match.hands, handText(side, points)]))
}

/** Troca uma mão já marcada por outra, ou por nenhuma, e acerta o placar e a ordem. */
function rewriteHand(match: Match, { position, side, points }: Hand, fixed: string | null): Match {
  let next = side ? withScore(match, side, scoreOf(match, side) - points) : match
  next = withHands(next, [...match.hands.slice(0, position - 1), ...(fixed ? [fixed] : []), ...match.hands.slice(position)])
  if (fixed) {
    const now = readHand(next.hands, position)
    if (now.side) next = withScore(next, now.side, Math.min(TARGET, scoreOf(next, now.side) + now.points))
  }
  return kindFor(next.score_a, next.score_b) === match.hand.kind ? next : freshHand(next)
}

function withStep(match: Match, hand: Partial<Match['hand']>): Match {
  return { ...match, hand: { ...match.hand, ...hand } }
}

/**
 * O estado depois da jogada, ou nulo quando a jogada não vale ou só o banco sabe o
 * resultado (desfazer depende do histórico guardado lá).
 */
export function predict(match: Match, action: Action): Match | null {
  if (match.status !== 'in_progress') return null
  const next = apply(match, action)
  if (!next) return null
  const winner = next.score_a === TARGET ? 'A' : next.score_b === TARGET ? 'B' : null
  return withOptions(winner ? { ...next, status: 'finished', winner } : next)
}

function apply(match: Match, action: Action): Match | null {
  const { hand, options } = match
  const undecidedEleven = hand.kind === 'eleven' && !hand.eleven_accepted

  switch (action.type) {
    case 'win_hand': {
      if (hand.raise_to !== null) return null
      if (undecidedEleven && action.side !== hand.eleven_side) return closeHand(match, action.side, 1)
      return closeHand(match, action.side, hand.kind === 'eleven' ? 3 : hand.stake)
    }

    case 'fix_hand': {
      if (!isFixable(match.hands, action.hand) || (action.side && (action.value < 1 || action.value > TARGET))) return null
      const fixed = handText(action.side, action.value)
      return fixed === match.hands[action.hand - 1] ? null : rewriteHand(match, readHand(match.hands, action.hand), fixed)
    }

    case 'drop_hand':
      return isFixable(match.hands, action.hand) ? rewriteHand(match, readHand(match.hands, action.hand), null) : null

    case 'remove_point': {
      if (scoreOf(match, action.side) === 0) return null
      const last = lastHand(match.hands, action.side)
      if (last) return rewriteHand(match, last, last.points > 1 ? handText(action.side, last.points - 1) : null)
      const corrected = withScore(match, action.side, scoreOf(match, action.side) - 1)
      return kindFor(corrected.score_a, corrected.score_b) === hand.kind ? corrected : freshHand(corrected)
    }

    case 'tie_hand':
      return hand.raise_to === null ? closeHand(match, null, 0) : null

    case 'trick': {
      if (hand.raise_to !== null) return null
      const playing = undecidedEleven ? withStep(match, { eleven_accepted: true, stake: 3 }) : match
      const tricks = [...hand.tricks, action.side ?? 'E'] as Trick[]
      const outcome = handOutcome(tricks)
      if (!outcome) return withStep(playing, { tricks })
      return closeHand(playing, outcome === 'E' ? null : outcome, outcome === 'E' ? 0 : playing.hand.stake)
    }

    case 'call_raise':
      if (!(action.side === 'A' ? options.raise_a : options.raise_b)) return null
      return withStep(match, { raise_by: action.side, raise_to: nextStake(hand.stake) })

    case 'accept_raise':
      if (hand.raise_to === null) return null
      return withStep(match, { stake: hand.raise_to, raise_right: otherSide(hand.raise_by!), raise_by: null, raise_to: null })

    case 'counter_raise':
      if (!options.counter_raise) return null
      return withStep(match, { stake: hand.raise_to!, raise_by: otherSide(hand.raise_by!), raise_to: nextStake(hand.raise_to!) })

    case 'fold_raise':
      return hand.raise_to === null ? null : closeHand(match, hand.raise_by, hand.stake)

    case 'set_stake':
      if (action.value === hand.stake || !options.stakes.includes(action.value)) return null
      return withStep(match, { stake: action.value, raise_right: null })

    case 'play_eleven':
      return undecidedEleven ? withStep(match, { eleven_accepted: true, stake: 3 }) : null

    case 'fold_eleven':
      return undecidedEleven ? closeHand(match, otherSide(hand.eleven_side!), 1) : null

    case 'set_dealer':
      return action.seat >= 0 && action.seat <= 3 ? withStep(match, { dealer: action.seat }) : null

    case 'set_score': {
      const { a, b } = action
      if (Math.min(a, b) < 0 || Math.max(a, b) > 11 || (a === match.score_a && b === match.score_b)) return null
      const corrected = { ...match, score_a: a, score_b: b, hands: [...match.hands, '='] }
      return kindFor(a, b) === hand.kind ? corrected : freshHand(corrected)
    }

    case 'undo':
      return null
  }
}

/** Os argumentos de match_action para cada jogada. */
export function actionParams(action: Action) {
  return {
    p_action: action.type,
    p_side: 'side' in action ? (action.side ?? undefined) : undefined,
    p_value: 'value' in action ? action.value : 'seat' in action ? action.seat : undefined,
    p_score_a: 'a' in action ? action.a : undefined,
    p_score_b: 'b' in action ? action.b : undefined,
    p_hand: 'hand' in action ? action.hand : undefined,
  }
}
