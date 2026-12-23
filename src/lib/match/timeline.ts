import type { MatchEvent, Side, Trick } from '@/lib/types'
import { handsIn, stakeName } from './rules'

export type TimelineEntry = {
  key: string
  kind: 'inicio' | 'mao' | 'empate' | 'ajuste' | 'aviso' | 'fim' | 'andamento'
  /** Número da mão. Duas mãos marcadas de uma vez: a primeira delas. */
  hand: number | null
  /** Quantas mãos esta marcação representa. */
  hands: number
  /** Lugar na lista de mãos da partida, quando ainda dá para corrigir. */
  position: number | null
  side: Side | null
  points: number | null
  title: string
  /** O caminho até o resultado: quem pediu, quem aceitou, o que foi corrigido. */
  notes: string[]
  /** O placar depois disto, já com as correções. */
  score: [number, number]
  tricks: Trick[]
  at: string
  undone: boolean
  undoneBy: string | null
}

type Names = { side: (side: Side) => string; person: (id: string | null) => string }

const HAND_ENDS = new Set<MatchEvent['type']>(['hand_won', 'raise_declined', 'eleven_folded', 'hand_tied'])
/** Lances que explicam a mão, mas não mexem no placar. */
const HAND_STEPS = new Set<MatchEvent['type']>(['raise_called', 'raise_accepted', 'stake_set', 'eleven_played', 'trick_recorded'])
/** Somar de 1 em 1 não é correção: os toques vêm colados. */
const COUNTING_MS = 4_000

const TIED = 'Mão empatada, ninguém pontuou'

/**
 * Transforma o registro do banco em uma história que dá para ler: cada mão vira uma linha,
 * com os pedidos de truco dentro dela. Corrigir uma mão muda a linha dela e deixa anotado
 * como era. Refaz, lance a lance, a mesma lista de mãos que o banco guarda na partida.
 */
export function buildTimeline(events: MatchEvent[], names: Names): TimelineEntry[] {
  const entries: TimelineEntry[] = []
  /** Espelho de matches.hands. Nulo: placar corrigido à mão, que fecha o que veio antes. */
  let hands: (TimelineEntry | null)[] = []
  const touched = new Map<TimelineEntry, number>()
  let steps: MatchEvent[] = []

  const entry = (event: MatchEvent, fields: Partial<TimelineEntry> & Pick<TimelineEntry, 'kind' | 'title'>): TimelineEntry => ({
    key: String(event.seq),
    hand: event.hand_number,
    hands: 1,
    position: null,
    side: event.side,
    points: null,
    notes: [],
    score: [event.score_a, event.score_b],
    tricks: [],
    at: event.created_at,
    undone: event.undone_at !== null,
    undoneBy: event.undone_at ? names.person(event.undone_by) : null,
    ...fields,
  })
  const say = (side: Side | null, points: number) => (side ? `+${points} para ${names.side(side)}` : 'mão empatada')

  for (const event of events) {
    const { type, details, side } = event
    const undone = event.undone_at !== null

    if (HAND_STEPS.has(type)) {
      if (undone) entries.push(entry(event, { kind: 'ajuste', title: stepNote(event, names) }))
      else steps.push(event)
      continue
    }

    if (HAND_ENDS.has(type)) {
      const closed = entry(event, {
        kind: side ? 'mao' : 'empate',
        title: side ? names.side(side) : TIED,
        points: side ? event.points : null,
        notes: undone ? [] : [...steps.map((step) => stepNote(step, names)), ...endNotes(event, names)],
        tricks: (details.tricks as Trick[] | undefined) ?? [],
      })
      entries.push(closed)
      if (!undone) {
        hands.push(closed)
        touched.set(closed, Date.parse(event.created_at))
        steps = []
      }
      continue
    }

    switch (type) {
      case 'match_started':
        entries.push(entry(event, { kind: 'inicio', title: `${names.person(event.actor_id)} começou a partida` }))
        break
      case 'hand_fixed': {
        const { position, to } = details as { position: number; to: string | null }
        const hand = hands[position - 1]
        if (undone || !hand) break
        if (to === null) {
          hands = hands.filter((_, index) => index !== position - 1)
          hand.undone = true
          hand.undoneBy = names.person(event.actor_id)
          break
        }
        const before = say(hand.side, hand.points ?? 0)
        const now = { side: side, points: side ? Number(to.slice(1)) : null }
        const at = Date.parse(event.created_at)
        const counting = now.side === hand.side && (now.points ?? 0) > (hand.points ?? 0) && at - touched.get(hand)! < COUNTING_MS
        if (!counting) hand.notes.push(`Corrigida por ${names.person(event.actor_id)}, era ${before}`)
        if (now.side !== hand.side) hand.tricks = []
        Object.assign(hand, now, { kind: now.side ? 'mao' : 'empate', title: now.side ? names.side(now.side) : TIED })
        touched.set(hand, at)
        break
      }
      case 'point_removed':
        entries.push(entry(event, { kind: 'ajuste', title: `Ponto tirado de ${names.side(side!)}`, points: -1 }))
        break
      case 'score_set': {
        const from = details.from as { A: number; B: number }
        entries.push(entry(event, { kind: 'ajuste', title: `Placar corrigido, estava ${from.A} a ${from.B}` }))
        if (!undone) hands.push(null)
        break
      }
      case 'dealer_set':
        entries.push(entry(event, { kind: 'aviso', title: 'Mão e pé corrigidos' }))
        break
      case 'scorer_changed':
        entries.push(entry(event, { kind: 'aviso', title: `${names.person(String(details.to))} passou a marcar` }))
        break
      case 'match_finished':
        entries.push(entry(event, { kind: 'fim', title: `Doze! ${names.side(side!)} venceram` }))
        break
      case 'match_cancelled':
        entries.push(entry(event, { kind: 'fim', title: `${names.person(event.actor_id)} cancelou a partida`, notes: reason(details) }))
        break
      case 'admin_score_corrected':
        entries.push(entry(event, { kind: 'aviso', title: `${names.person(event.actor_id)} corrigiu o resultado`, notes: reason(details) }))
        break
      case 'admin_reopened':
        entries.push(entry(event, { kind: 'aviso', title: `${names.person(event.actor_id)} reabriu a partida`, notes: reason(details) }))
        break
      case 'admin_voided':
        entries.push(entry(event, { kind: 'fim', title: `${names.person(event.actor_id)} anulou a partida`, notes: reason(details) }))
        break
      case 'undone':
        // O lance desfeito já aparece riscado no lugar dele.
        break
    }
  }

  const sealed = hands.lastIndexOf(null)
  hands.forEach((hand, index) => {
    if (hand && index > sealed) hand.position = index + 1
  })
  const { number, score } = recount(entries, events)

  if (steps.length > 0) {
    const last = steps[steps.length - 1]
    entries.push(entry(last, { key: 'agora', kind: 'andamento', title: `Mão ${number} em jogo`, hand: number, notes: steps.map((step) => stepNote(step, names)), side: null, score }))
  }
  return entries
}

/** Depois das correções, refaz a numeração das mãos e o placar de cada linha. */
function recount(entries: TimelineEntry[], events: MatchEvent[]) {
  const absolute = new Set(events.filter(({ type }) => type === 'score_set' || type === 'admin_score_corrected').map(({ seq }) => String(seq)))
  let number = 1
  let score: [number, number] = [0, 0]
  for (const entry of entries) {
    if (entry.undone) continue
    if (absolute.has(entry.key)) score = entry.score
    else if (entry.side && entry.points) {
      const add = (side: Side, value: number) => (entry.side === side ? Math.max(0, Math.min(12, value + entry.points!)) : value)
      score = [add('A', score[0]), add('B', score[1])]
    }
    if (entry.kind === 'mao' || entry.kind === 'empate') {
      entry.hand = number
      entry.hands = handsIn(entry.points ?? 0)
      number += entry.hands
    }
    entry.score = score
  }
  return { number, score }
}

function stepNote({ type, side, stake, details }: MatchEvent, names: Names) {
  switch (type) {
    case 'raise_called':
      return `${names.side(side!)} ${details.counter ? 'aumentaram para' : 'pediram'} ${stakeName(stake!)}`
    case 'raise_accepted':
      return `${names.side(side!)} aceitaram`
    case 'stake_set':
      return `Mão valendo ${stake}`
    case 'eleven_played':
      return 'Mão de onze, foram para o jogo'
    default:
      return side ? `${details.trick}ª rodada de ${names.side(side)}` : `${details.trick}ª rodada empatou`
  }
}

function endNotes({ type, side, stake, details }: MatchEvent, names: Names) {
  const other = side ? names.side(side === 'A' ? 'B' : 'A') : ''
  if (type === 'raise_declined') return [`${other} correram do ${stakeName(stake!)}`]
  if (type === 'eleven_folded') return [`Mão de onze, ${other} correram`]
  if (details.kind === 'iron') return ['Mão de ferro']
  return []
}

function reason(details: Record<string, unknown>) {
  const text = typeof details.reason === 'string' ? details.reason.trim() : ''
  return text ? [text.charAt(0).toUpperCase() + text.slice(1)] : []
}
