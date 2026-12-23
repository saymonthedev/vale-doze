'use client'

import { ArrowLeftIcon, PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { SuitIcon } from '@/components/brand/suit'
import { EraseSheet } from '@/components/match/erase-sheet'
import { SIDE_SUIT } from '@/components/match/score-card'
import { PlayerButton } from '@/components/player/player-card'
import { PlayerAvatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { dayOf, formatDayTitle, formatDuration, formatTime } from '@/lib/format'
import { countHands, scoreOf } from '@/lib/match/rules'
import type { RoomState, RoomStore } from '@/lib/match/room-store'
import type { TimelineEntry } from '@/lib/match/timeline'
import { isAdmin, isLeader, type Side } from '@/lib/types'
import { CorrectionSheet } from './correction'
import { History } from './history'
import { RaceChart } from './race-chart'
import { RematchButton } from './rematch'
import type { Table } from './seats'

/** Partida encerrada: o resultado, como ela andou e cada lance registrado. */
export function FinishedRoom({ state, table, entries, groupHref, groupName, store }: { state: RoomState; table: Table; entries: TimelineEntry[]; groupHref: string; groupName: string; store: RoomStore }) {
  const { match, role } = state
  const router = useRouter()
  const [correcting, setCorrecting] = useState(false)
  const [erasing, setErasing] = useState(false)
  const cancelled = match.status === 'cancelled'
  const end = match.finished_at ?? match.cancelled_at ?? match.started_at
  const voided = state.events.findLast((event) => event.type === 'admin_voided' || event.type === 'match_cancelled')
  const reason = cancelled && typeof voided?.details.reason === 'string' ? voided.details.reason : null
  const hands = countHands(match.hands)

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:pt-8">
      <Link href={groupHref} className="-ml-1 inline-flex h-11 items-center gap-2 rounded-lg pr-3 pl-1 type-label text-[0.95rem] text-fog transition-colors hover:text-ivory">
        <ArrowLeftIcon weight="bold" className="text-lg" aria-hidden="true" />
        {groupName}
      </Link>

      <header className="mt-2 text-center">
        <h1 className="type-display text-[2.4rem] lg:text-[3.2rem]">{match.name ?? `Partida ${match.number}`}</h1>
        <p className="mt-2 text-fog">
          {formatDayTitle(dayOf(end))}, {formatTime(end)}
        </p>
        {cancelled && (
          <p className="mx-auto mt-4 max-w-[44ch] rounded-xl bg-canary/12 px-4 py-3 text-[0.95rem] text-[#fbe3a0]">
            {voided?.type === 'admin_voided' ? 'Partida anulada por um admin.' : 'Partida cancelada.'} Não conta para o ranking.{reason && ` Motivo: ${reason}`}
          </p>
        )}
      </header>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-3 sm:gap-6">
        <SideResult side="A" state={state} table={table} />
        <span className="mt-10 type-display text-[2rem] text-fog-dim sm:mt-14">×</span>
        <SideResult side="B" state={state} table={table} />
      </div>

      <dl className="mt-8 grid grid-cols-3 divide-x divide-ivory/12 rounded-2xl bg-felt-850 py-4 text-center">
        <Fact label="de jogo">{formatDuration((Date.parse(end) - Date.parse(match.started_at)) / 1000)}</Fact>
        <Fact label={hands === 1 ? 'mão' : 'mãos'}>{hands}</Fact>
        <Fact label="marcou">{table.person(match.scorer_id).display_name}</Fact>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2.5 *:flex-1 empty:hidden">
        {!cancelled && <RematchButton match={match} seats={table.seats.map((player) => player.id)} />}
        {!cancelled && isAdmin(role) && (
          <Button look="pano" size="lg" icon={<PencilSimpleIcon weight="bold" className="text-lg" />} onClick={() => setCorrecting(true)}>
            Corrigir resultado
          </Button>
        )}
        {isLeader(role) && (
          <Button look="perigo" size="lg" icon={<TrashIcon weight="bold" className="text-lg" />} onClick={() => setErasing(true)}>
            Apagar partida
          </Button>
        )}
      </div>

      {hands > 1 && (
        <section className="mt-10">
          <h2 className="mb-4 type-display text-[1.6rem]">Como foi a corrida</h2>
          <RaceChart entries={entries} names={{ A: table.duo('A'), B: table.duo('B') }} />
        </section>
      )}

      <section className="mt-10">
        <h2 className="mb-2 type-display text-[1.6rem]">Histórico da partida</h2>
        <p className="mb-3 text-[0.95rem] text-fog">O que foi desfeito aparece riscado.</p>
        <History entries={entries} />
      </section>

      <CorrectionSheet open={correcting} onOpenChange={setCorrecting} match={match} table={table} store={store} />
      <EraseSheet
        open={erasing}
        onOpenChange={setErasing}
        groupId={match.group_id}
        ids={[match.id]}
        cancelled={cancelled}
        onErased={() => {
          router.replace(`${groupHref}/partidas`)
          router.refresh()
        }}
      />
    </main>
  )
}

function SideResult({ side, state: { match }, table }: { side: Side; state: RoomState; table: Table }) {
  const won = match.winner === side
  const lost = match.winner !== null && !won
  return (
    <div className="flex min-w-0 flex-col items-center gap-3">
      <span
        className={cn(
          'relative grid h-28 w-24 place-items-center rounded-card bg-ivory shadow-card sm:h-36 sm:w-31',
          side === 'A' ? 'text-copas' : 'text-ink',
          won && 'shadow-[0_0_0_4px_var(--color-canary),0_18px_34px_-14px_rgb(0_0_0/.7)]',
          lost && 'brightness-[.74]',
        )}
      >
        <SuitIcon suit={SIDE_SUIT[side]} className="absolute top-2 left-2 size-4" />
        <span className="type-display text-[5rem] tabular sm:text-[6.6rem]">{scoreOf(match, side)}</span>
      </span>
      <p className={cn('h-6 type-label text-canary', !won && 'invisible')}>Venceram</p>
      <ul className="flex w-full flex-col items-center gap-2.5">
        {table.side(side).map((player) => (
          <li key={player.id} className="max-w-full">
            <PlayerButton player={player} groupId={match.group_id} className="flex max-w-full items-center gap-2.5 rounded-full py-0.5 pr-3 transition-colors hover:bg-ivory/7">
              <PlayerAvatar player={player} className="size-10" />
              <span className="min-w-0 text-left leading-tight">
                <span className="line-clamp-2 text-[0.98rem] break-words">{player.display_name}</span>
                <span className="block truncate text-[0.88rem] text-fog">@{player.tag}</span>
              </span>
            </PlayerButton>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end px-2">
      <dt className="text-sm text-fog">{label}</dt>
      <dd className="truncate type-display text-[1.5rem] leading-[1.15]">{children}</dd>
    </div>
  )
}
