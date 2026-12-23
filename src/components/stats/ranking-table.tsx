'use client'

import { useState, type ReactNode } from 'react'
import { isRed } from '@/components/brand/playing-card'
import { SuitIcon } from '@/components/brand/suit'
import { PlayerButton } from '@/components/player/player-card'
import { AvatarStack, PlayerAvatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/field'
import type { Suit } from '@/lib/avatar/options'
import { cn } from '@/lib/cn'
import { duoNames, formatNumber, formatPercent } from '@/lib/format'
import { DUO_METRICS, PLAYER_METRICS, fairMinimum, rank, type DuoMetricKey, type Metric, type PlayerMetricKey } from '@/lib/stats/ranking'
import type { DuoStats, People, PlayerStats } from '@/lib/types'

const FOLDED = 8

/** As quatro primeiras posições são as manilhas, da mais forte para a mais fraca. */
const MANILHAS: Suit[] = ['paus', 'copas', 'espadas', 'ouros']

export function Position({ place, className }: { place: number | null; className?: string }) {
  const suit = place ? MANILHAS[place - 1] : undefined
  if (!suit) return <span className={cn('grid h-11 w-8.5 place-items-center type-display text-[1.3rem] text-fog tabular', className)}>{place ?? '–'}</span>
  return (
    <span className={cn('grid h-11 w-8.5 content-center justify-items-center gap-0.5 rounded-md bg-ivory shadow-[0_2px_5px_rgb(0_0_0/.4)]', isRed(suit) ? 'text-copas' : 'text-ink', className)}>
      <span className="type-display text-[1.25rem] tabular">{place}</span>
      <SuitIcon suit={suit} className="size-3" />
    </span>
  )
}

type Column<Key extends string, Stats> = { label: string; metric: Key; read: (stats: Stats) => string }

function Ranking<Key extends string, Stats extends PlayerStats | DuoStats>({
  title,
  list,
  metrics,
  columns,
  identify,
  who,
  pinned = () => false,
  whoLabel,
}: {
  title: string
  list: Stats[]
  metrics: Metric<Key, Stats>[]
  columns: Column<Key, Stats>[]
  identify: (stats: Stats) => string
  who: (stats: Stats, detail: ReactNode) => ReactNode
  /** Aparece mesmo com a lista recolhida, e em destaque. */
  pinned?: (stats: Stats) => boolean
  whoLabel: string
}) {
  const [key, setKey] = useState(metrics[0].key)
  const [everyone, setEveryone] = useState(false)
  const metric = metrics.find((item) => item.key === key)!
  const ranked = rank(list, metric)
  const shown = everyone ? ranked : ranked.filter(({ stats }, index) => index < FOLDED || pinned(stats))
  const minimum = fairMinimum(list)

  return (
    <section className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
        <h2 className="type-display text-[1.6rem]">{title}</h2>
        <Select label={`Ordenar ${title.toLowerCase()} por`} hideLabel value={key} onChange={(event) => setKey(event.target.value as Key)} className="w-58 max-w-full">
          {metrics.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
            </option>
          ))}
        </Select>
      </div>
      <table className="w-full border-collapse">
        <thead className="max-lg:sr-only">
          <tr className="text-[0.88rem] text-fog">
            <th scope="col" className="w-12 pb-2 text-left font-normal">
              <span className="sr-only">Posição</span>
            </th>
            <th scope="col" className="w-full pb-2 pl-1 text-left align-bottom font-normal">
              {whoLabel}
            </th>
            {columns.map((column) => (
              <th key={column.label} scope="col" aria-sort={column.metric === key ? 'descending' : undefined} className="pb-2 pl-5 text-right align-bottom font-normal nth-last-2:pr-3">
                <button type="button" onClick={() => setKey(column.metric)} className={cn('-my-1.5 rounded-md py-1.5 text-right leading-tight hover:text-ivory', column.metric === key && 'type-label text-canary')}>
                  {column.label}
                </button>
              </th>
            ))}
            <th scope="col" className="sr-only">
              {metric.label}
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map(({ stats, position, value }) => (
            <tr key={identify(stats)} className={cn('border-t border-ivory/8', pinned(stats) && 'bg-felt-700/70')}>
              <td className="w-12 py-2 pl-1.5">
                <Position place={position} />
              </td>
              <th scope="row" className="w-full max-w-0 py-2 pl-1 text-left font-normal">
                {who(
                  stats,
                  position === null
                    ? `Entra com ${minimum} partidas`
                    : `${formatNumber(stats.wins)} V, ${formatNumber(stats.losses)} D, ${formatPercent(stats.win_rate)}`,
                )}
              </th>
              {columns.map((column) => (
                <td key={column.label} className={cn('py-2 pl-5 text-right text-[1.02rem] tabular nth-last-2:pr-3 max-lg:hidden', column.metric === key ? 'type-label text-canary' : 'text-ivory/85')}>
                  {column.read(stats)}
                </td>
              ))}
              <td className="py-2 pr-2.5 pl-3 text-right whitespace-nowrap lg:hidden">
                <span className={cn('block type-display text-[1.6rem] tabular', position === null && 'text-fog-dim')}>{metric.format(value)}</span>
                <span className="block text-[0.82rem] leading-tight text-fog">{metric.unit(value)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {ranked.length > shown.length || everyone ? (
        <Button look="liso" className="mt-2 w-full" onClick={() => setEveryone((value) => !value)}>
          {everyone ? 'Mostrar menos' : `Ver a lista inteira (${ranked.length})`}
        </Button>
      ) : null}
    </section>
  )
}

export function PlayerRanking({ players, people, viewerId, groupId }: { players: PlayerStats[]; people: People; viewerId: string; groupId: string }) {
  return (
    <Ranking<PlayerMetricKey, PlayerStats>
      title="Jogadores"
      whoLabel="Jogador"
      list={players.filter(({ user_id }) => people[user_id])}
      metrics={PLAYER_METRICS}
      identify={({ user_id }) => user_id}
      pinned={({ user_id }) => user_id === viewerId}
      who={({ user_id }, detail) => {
        const player = people[user_id]
        return (
          <PlayerButton player={player} groupId={groupId} className="flex w-full min-w-0 items-center gap-3">
            <PlayerAvatar player={player} className="size-11" />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate type-label text-[1.05rem]">
                {player.display_name}
                {user_id === viewerId && <span className="ml-1.5 text-[0.88rem] font-normal text-fog">você</span>}
              </span>
              <span className="mt-0.5 block truncate text-[0.88rem] text-fog lg:hidden">{detail}</span>
              <span className="mt-0.5 block truncate text-[0.88rem] text-fog max-lg:hidden">@{player.tag}</span>
            </span>
          </PlayerButton>
        )
      }}
      columns={[
        { label: 'Partidas', metric: 'partidas', read: (s) => formatNumber(s.matches) },
        { label: 'Vitórias', metric: 'vitorias', read: (s) => formatNumber(s.wins) },
        { label: 'Derrotas', metric: 'derrotas', read: (s) => formatNumber(s.losses) },
        { label: 'Aproveitamento', metric: 'aproveitamento', read: (s) => formatPercent(s.win_rate) },
        { label: 'Pontos', metric: 'pontos', read: (s) => formatNumber(s.points) },
        { label: 'Vitórias seguidas', metric: 'sequencia', read: (s) => formatNumber(s.best_win_streak) },
        { label: 'Derrotas seguidas', metric: 'jejum', read: (s) => formatNumber(s.worst_loss_streak) },
      ]}
    />
  )
}

export function DuoRanking({ duos, people }: { duos: DuoStats[]; people: People }) {
  return (
    <Ranking<DuoMetricKey, DuoStats>
      title="Duplas"
      whoLabel="Dupla"
      list={duos.filter(({ players }) => players.every((id) => people[id]))}
      metrics={DUO_METRICS}
      identify={({ duo_key }) => duo_key}
      who={({ players }, detail) => {
        const pair = players.map((id) => people[id])
        return (
          <span className="flex min-w-0 items-center gap-3">
            <AvatarStack players={pair} size="size-9" />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="line-clamp-2 type-label text-[1.05rem] leading-[1.15] break-words lg:line-clamp-1">{duoNames(pair, true)}</span>
              <span className="mt-0.5 block truncate text-[0.88rem] text-fog lg:hidden">{detail}</span>
            </span>
          </span>
        )
      }}
      columns={[
        { label: 'Partidas', metric: 'partidas', read: (s) => formatNumber(s.matches) },
        { label: 'Vitórias', metric: 'vitorias', read: (s) => formatNumber(s.wins) },
        { label: 'Derrotas', metric: 'derrotas', read: (s) => formatNumber(s.losses) },
        { label: 'Aproveitamento', metric: 'aproveitamento', read: (s) => formatPercent(s.win_rate) },
        { label: 'Pontos', metric: 'pontos', read: (s) => formatNumber(s.points) },
      ]}
    />
  )
}
