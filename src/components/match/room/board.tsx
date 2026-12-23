'use client'

import { CrownSimpleIcon } from '@phosphor-icons/react/dist/ssr'
import { useState } from 'react'
import { Chip, STAKE_TONES } from '@/components/brand/chip'
import { RoleTag } from '@/components/match/match-table'
import { ScoreCard, Tentos } from '@/components/match/score-card'
import { PlayerButton } from '@/components/player/player-card'
import { PlayerAvatar } from '@/components/ui/avatar'
import { cn } from '@/lib/cn'
import { plural, shortName } from '@/lib/format'
import { scoreOf, stakeName } from '@/lib/match/rules'
import type { Match, Side } from '@/lib/types'
import { roleOf, type Table } from './seats'
import { worth } from './use-marker'
import type { Order } from './use-order'

const SIDES = ['A', 'B'] as const

/** Quantos pontos acabaram de entrar, para a animação. */
function useGain(score: number) {
  const [seen, setSeen] = useState({ score, value: 0, key: 0 })
  if (seen.score !== score) setSeen({ score, value: score - seen.score, key: seen.key + 1 })
  return seen.value ? { value: seen.value, key: seen.key } : null
}

/** As duas duplas, frente a frente, com o placar do tamanho da mesa. */
export function Board({
  match,
  table,
  order,
  onTap,
  onRole,
  className,
}: {
  match: Match
  table: Table
  order: Order
  /** Só para quem marca. */
  onTap?: (side: Side) => void
  onRole?: () => void
  className?: string
}) {
  const gains = { A: useGain(match.score_a), B: useGain(match.score_b) }
  const { hand } = match
  const live = match.status === 'in_progress'
  const waiting = hand.raise_to !== null
  const leader = match.score_a === match.score_b ? null : match.score_a > match.score_b ? 'A' : 'B'

  return (
    <div className={cn('grid min-h-0 grid-cols-2 grid-rows-[auto_minmax(0,1fr)_auto] gap-x-3 sm:gap-x-5', className)}>
      {SIDES.map((side) => (
        <ul key={side} className={cn('row-start-1 flex min-w-0 flex-col gap-1 pb-4 deitado:pb-3', side === 'B' && 'items-end')}>
          {table.side(side).map((player) => {
            const role = live ? roleOf(order.dealer, player.seat) : null
            return (
              <li key={player.id} className={cn('flex h-9 max-w-full min-w-0 items-center gap-2', side === 'B' && 'flex-row-reverse')}>
                <PlayerButton player={player} groupId={match.group_id} className={cn('flex min-w-0 items-center gap-2', side === 'B' && 'flex-row-reverse text-right')}>
                  <PlayerAvatar player={player} className="size-8.5 lg:size-10" />
                  <span className="min-w-0 leading-[1.15]">
                    <span className="block truncate type-label text-[1rem] lg:text-[1.1rem]">{shortName(player.display_name)}</span>
                    <span className="block truncate text-[0.82rem] text-fog baixo:hidden deitado:hidden">@{player.tag}</span>
                  </span>
                </PlayerButton>
                {role &&
                  (onRole ? (
                    <button
                      type="button"
                      onClick={onRole}
                      aria-label={`${player.display_name} é o ${role.toLowerCase()}: ${role === 'Mão' ? 'começa a mão' : 'dá as cartas'}. Mudar`}
                      className="-my-1 shrink-0 rounded-md py-2"
                    >
                      <RoleTag key={`${role}-${order.number}`} role={role} className="block animate-ficha" />
                    </button>
                  ) : (
                    <RoleTag key={`${role}-${order.number}`} role={role} className="shrink-0 animate-ficha" />
                  ))}
              </li>
            )
          })}
        </ul>
      ))}

      {SIDES.map((side) => {
        const score = scoreOf(match, side)
        const points = worth(match, side)
        return (
          <ScoreCard
            key={side}
            side={side}
            score={score}
            gain={gains[side]}
            dimmed={waiting}
            onTap={onTap && (() => onTap(side))}
            disabled={waiting}
            action={onTap && live ? `+${points}` : undefined}
            label={`${table.duo(side)}: ${plural(score, 'ponto', 'pontos')}${onTap && !waiting ? `. Tocar marca mais ${points}` : ''}`}
            className={cn('row-start-2 h-full min-h-0', side === 'A' ? 'col-start-1' : 'col-start-2')}
            badge={
              waiting && hand.raise_by === side ? (
                <span key={hand.raise_to} className="pointer-events-none absolute inset-0 z-1 grid place-items-center">
                  <span className="-rotate-[9deg]">
                    <span className="block animate-carimbo rounded-xl bg-copas px-[0.32em] pt-[0.16em] pb-[0.2em] type-display text-[min(31cqw,5.4rem)] text-ivory uppercase shadow-[0_0_0_4px_#fbf7ec,0_12px_26px_rgb(0_0_0/.5)]">
                      {stakeName(hand.raise_to!)}!
                    </span>
                  </span>
                </span>
              ) : (
                leader === side &&
                live && (
                  <span className="pointer-events-none absolute top-[max(4cqmin,.8rem)] right-[4cqmin] z-1 flex items-center gap-1.5 rounded-full bg-canary p-1.5 type-label text-sm leading-none whitespace-nowrap text-ink [@container_(min-height:16rem)]:px-2.5">
                    <CrownSimpleIcon weight="fill" className="size-4" aria-hidden="true" />
                    <span className="hidden [@container_(min-height:16rem)]:inline">na frente</span>
                  </span>
                )
              )
            }
          />
        )
      })}

      {hand.stake > 1 && live && !waiting && (
        // Embaixo, entre as duas cartas: ali não cobre número nenhum.
        <div className="pointer-events-none relative z-10 col-span-2 col-start-1 row-start-2 h-full w-0 place-self-center [container-type:size]" role="img" aria-label={`A mão vale ${hand.stake}`}>
          <Chip
            key={hand.stake}
            tone={STAKE_TONES[hand.stake]}
            className="absolute bottom-[calc(3.5%+clamp(1.15rem,7.5cqh,1.8rem)-.4rem)] left-1/2 grid size-[clamp(3rem,21cqh,4.6rem)] -translate-x-1/2 animate-ficha drop-shadow-[0_8px_12px_rgb(0_0_0/.5)]"
          >
            {hand.stake}
          </Chip>
        </div>
      )}

      {SIDES.map((side) => (
        <Tentos key={side} side={side} score={scoreOf(match, side)} className="row-start-3 mt-5 deitado:mt-4" />
      ))}
    </div>
  )
}
