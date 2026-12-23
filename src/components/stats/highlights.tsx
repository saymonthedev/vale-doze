import { isRed } from '@/components/brand/playing-card'
import { SuitIcon } from '@/components/brand/suit'
import { PlayerButton } from '@/components/player/player-card'
import { AvatarStack } from '@/components/ui/avatar'
import type { Suit } from '@/lib/avatar/options'
import { cn } from '@/lib/cn'
import { duoNames, formatNumber, formatPercent, shortName } from '@/lib/format'
import { DUO_METRICS, PLAYER_METRICS, rank, type Metric, type PlayerMetricKey } from '@/lib/stats/ranking'
import type { DuoStats, GroupDashboard, People, Player, PlayerStats } from '@/lib/types'

/** Os totais do que está na tela, em uma linha de placar. */
export function Totals({ totals, rate }: { totals: GroupDashboard['totals']; rate: { value: number; label: string } | null }) {
  const items = [
    { value: formatNumber(totals.matches), label: totals.matches === 1 ? 'partida encerrada' : 'partidas encerradas' },
    { value: formatNumber(totals.live), label: 'em andamento', live: totals.live > 0 },
    { value: formatNumber(totals.points), label: 'pontos marcados' },
    { value: rate ? formatPercent(rate.value) : '–', label: rate?.label ?? 'seu aproveitamento' },
  ]
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-5 border-y border-ivory/12 py-5 md:grid-cols-4">
      {items.map(({ value, label, ...item }) => (
        <div key={label} className="flex min-w-0 flex-col-reverse justify-end">
          <dt className="mt-1.5 text-[0.95rem] leading-snug text-fog">{label}</dt>
          <dd className="flex items-center gap-2.5 type-display text-[2.6rem] tabular">
            {value}
            {'live' in item && item.live && <span className="size-2.5 animate-pulso rounded-full bg-copas-light" aria-hidden="true" />}
          </dd>
        </div>
      ))}
    </dl>
  )
}

const metric = (key: PlayerMetricKey) => PLAYER_METRICS.find((item) => item.key === key)!

/** O quadro de honra (e o de desonra), em cartas viradas na mesa. */
export function Highlights({ players, duos, people, groupId }: { players: PlayerStats[]; duos: DuoStats[]; people: People; groupId: string }) {
  const first = (key: PlayerMetricKey) => {
    const kind = metric(key)
    const top = rank(players, kind).find(({ position }) => position === 1)
    return top && top.value > 0 ? { people: [people[top.stats.user_id]], ...read(kind, top.value) } : null
  }
  const pair = rank(duos, DUO_METRICS[0]).find(({ value }) => value > 0)

  const cards: { title: string; suit: Suit; top: { people: Player[]; value: string; unit: string } | null }[] = [
    { title: 'Quem mais ganha', suit: 'paus', top: first('vitorias') },
    { title: 'Dupla que mais ganha', suit: 'copas', top: pair ? { people: pair.stats.players.map((id) => people[id]), ...read(DUO_METRICS[0], pair.value) } : null },
    { title: 'Melhor aproveitamento', suit: 'espadas', top: first('aproveitamento') },
    { title: 'Mais pontos', suit: 'ouros', top: first('pontos') },
    { title: 'Maior sequência', suit: 'paus', top: first('sequencia') },
    { title: 'Quem mais perde', suit: 'copas', top: first('derrotas') },
  ]
  return (
    <ul className="grid min-w-0 grid-cols-2 gap-3 lg:gap-4">
      {cards.map(({ title, suit, top }) => top && <HighlightCard key={title} title={title} suit={suit} groupId={groupId} {...top} />)}
    </ul>
  )
}

function read<Key extends string, Stats extends PlayerStats | DuoStats>({ format, unit }: Metric<Key, Stats>, value: number) {
  return { value: format(value), unit: unit(value) }
}

function HighlightCard({ title, suit, people, value, unit, groupId }: { title: string; suit: Suit; people: Player[]; value: string; unit: string; groupId: string }) {
  const present = people.filter(Boolean)
  const name = present.length > 1 ? duoNames(present, true) : shortName(present[0]?.display_name ?? '')
  const face = 'flex size-full min-w-0 flex-col rounded-card bg-ivory px-3.5 pt-3 pb-3.5 text-left text-ink shadow-card'
  const content = (
    <>
      <span className="flex items-start justify-between gap-2 type-label text-[0.95rem] leading-tight">
        {title}
        <SuitIcon suit={suit} className={cn('size-5 shrink-0', isRed(suit) && 'text-copas')} />
      </span>
      <span className="mt-auto flex items-end justify-between gap-2 pt-4">
        <AvatarStack players={present} size={present.length > 1 ? 'size-10' : 'size-13'} className="*:ring-ivory" />
        <span className="min-w-0 text-right">
          <span className={cn('block type-display text-[2.35rem] tabular', isRed(suit) && 'text-copas')}>{value}</span>
          <span className="block text-[0.85rem] leading-tight text-ink-soft">{unit}</span>
        </span>
      </span>
      <span className="mt-2.5 line-clamp-2 type-label text-[1.05rem] leading-tight break-words">{name}</span>
    </>
  )
  return (
    <li className="min-w-0">
      {present.length === 1 ? (
        <PlayerButton player={present[0]} groupId={groupId} aria-label={`${title}: ${name}, ${value} ${unit}. Ver a carta`} className={cn(face, 'transition-transform duration-200 ease-carta hover:-translate-y-0.5 active:translate-y-0')}>
          {content}
        </PlayerButton>
      ) : (
        <div className={face}>{content}</div>
      )}
    </li>
  )
}
