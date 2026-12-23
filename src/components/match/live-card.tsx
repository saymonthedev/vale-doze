'use client'

import Link from 'next/link'
import { Chip, STAKE_TONES } from '@/components/brand/chip'
import { PlayerAvatar } from '@/components/ui/avatar'
import { cn } from '@/lib/cn'
import { duoNames } from '@/lib/format'
import { useLiveMatch } from '@/lib/live/store'
import type { LiveMatch, Side } from '@/lib/types'
import { ScoreCard, Tentos } from './score-card'

export function sidePlayers<T>(players: T[], side: Side) {
  return side === 'A' ? [players[0], players[2]] : [players[1], players[3]]
}

/** Uma partida em andamento, vista de fora. O placar vira sozinho. */
export function LiveCard({ match: initial, viewerId, groupName }: { match: LiveMatch; viewerId: string; groupName?: string }) {
  const match = useLiveMatch(initial)
  const mine = match.players.some((player) => player.id === viewerId)
  const marking = match.scorer_id === viewerId
  const scorer = match.players.find((player) => player.id === match.scorer_id)
  const title = match.name ?? `Partida ${match.number}`

  return (
    <Link
      href={`/partida/${match.id}`}
      className={cn(
        'pano-linha @container block rounded-[22px] px-5 pt-5 pb-4.5 transition-colors duration-200',
        mine || marking ? 'bg-felt-700 hover:bg-felt-600' : 'bg-felt-850 hover:bg-felt-800',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="min-w-0 truncate type-label text-[1.02rem]">
          {title}
          {groupName && <span className="font-normal text-fog"> · {groupName}</span>}
        </h3>
        <span className="flex shrink-0 items-center gap-1.5 text-sm text-copas-light">
          <span className="size-2 animate-pulso rounded-full bg-copas-light" aria-hidden="true" />
          Mão {match.hand_number}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-start gap-3">
        {(['A', 'B'] as const).map((side) => {
          const players = sidePlayers(match.players, side)
          const score = side === 'A' ? match.score_a : match.score_b
          return (
            <div key={side} className={cn('flex min-w-0 flex-col gap-2.5', side === 'B' && 'col-start-3 row-start-1 items-end text-right')}>
              <div className={cn('flex items-center gap-3', side === 'B' && 'flex-row-reverse')}>
                <ScoreCard side={side} score={score} label={`${duoNames(players)}: ${score}`} className="h-[5.4rem] w-[4.1rem] shrink-0" />
                <span className="hidden flex-col gap-1.5 @min-[17.5rem]:flex">
                  {players.map((player) => (
                    <PlayerAvatar key={player.id} player={player} className="size-9.5" />
                  ))}
                </span>
              </div>
              <Tentos side={side} score={score} className="w-full max-w-44" />
              <p className="w-full text-[0.95rem] leading-snug">{duoNames(players, true)}</p>
            </div>
          )
        })}
        <div className="col-start-2 row-start-1 mt-5 flex flex-col items-center self-start">
          <Chip key={match.hand_stake} tone={STAKE_TONES[match.hand_stake]} className="size-11 animate-ficha">
            {match.hand_stake}
          </Chip>
          <span className="sr-only">A mão vale {match.hand_stake}</span>
        </div>
      </div>

      <p className="mt-3.5 text-sm text-fog">
        {marking ? 'Você está marcando. Toque para continuar.' : `${scorer?.display_name ?? 'Alguém do grupo'} está marcando. Toque para assistir.`}
      </p>
    </Link>
  )
}
