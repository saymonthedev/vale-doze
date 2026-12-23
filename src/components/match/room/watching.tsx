'use client'

import { ListBulletsIcon } from '@phosphor-icons/react/dist/ssr'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { PlayerAvatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { errorMessage } from '@/lib/errors'
import { otherSide, stakeName } from '@/lib/match/rules'
import type { RoomStore } from '@/lib/match/room-store'
import type { TimelineEntry } from '@/lib/match/timeline'
import { createClient } from '@/lib/supabase/client'
import type { Match, RoomUpdate } from '@/lib/types'
import { History } from './history'
import { leaderText, leadName, type Table } from './seats'
import type { Order } from './use-order'

/** O que quem assiste vê embaixo do placar: o que está acontecendo e os últimos lances. */
export function Watching({
  match,
  table,
  order,
  entries,
  scorerAway,
  scorerOnline,
  canClaim,
  store,
  onHistory,
}: {
  match: Match
  table: Table
  order: Order
  entries: TimelineEntry[]
  /** Fechou a sala. Pode ter ido só olhar outra tela. */
  scorerAway: boolean
  /** Ainda está no aplicativo. */
  scorerOnline: boolean
  canClaim: boolean
  store: RoomStore
  onHistory: () => void
}) {
  const scorer = table.person(match.scorer_id)
  const [busy, setBusy] = useState(false)
  const gone = scorerAway && !scorerOnline

  async function claim() {
    setBusy(true)
    const { data, error } = await createClient().rpc('claim_scoring', { p_match_id: match.id })
    setBusy(false)
    if (error) toast.error(errorMessage(error))
    else store.absorb(data as unknown as RoomUpdate)
  }

  return (
    <div className="flex flex-col gap-3">
      <Situation match={match} table={table} order={order} />
      <div className="flex min-h-12 items-center gap-3 rounded-2xl bg-felt-850 px-3 py-2">
        <PlayerAvatar player={scorer} online={!scorerAway} className="size-9" />
        <p className="min-w-0 flex-1 text-[0.95rem] leading-snug">
          <strong className="type-label">{scorer.display_name}</strong> {gone ? 'marca, mas saiu do ar.' : scorerAway ? 'marca, mas fechou o placar por enquanto.' : 'está marcando. Você assiste ao vivo.'}
        </p>
        {gone && canClaim && (
          <Button size="sm" loading={busy} onClick={claim}>
            Assumir
          </Button>
        )}
      </div>
      {/* No computador, o histórico inteiro já está do lado. */}
      <div className="lg:hidden deitado:hidden">
        <History entries={entries.slice(0, 2)} />
        {entries.length > 2 && (
          <Button look="liso" className="mt-1 w-full" icon={<ListBulletsIcon weight="bold" className="text-xl" />} onClick={onHistory}>
            Ver histórico
          </Button>
        )}
      </div>
    </div>
  )
}

function Situation({ match, table, order }: { match: Match; table: Table; order: Order }) {
  const { hand } = match
  let tone: 'copas' | 'canario' | null = null
  let title: ReactNode = leaderText(match, table)
  let text: ReactNode = (
    <>
      Mão {order.number}, valendo {hand.stake}: <strong className="type-label text-canary">{leadName(order.dealer, table)}</strong> começa
    </>
  )
  if (hand.raise_to !== null) {
    tone = 'copas'
    title = `${table.duo(hand.raise_by!)} pediram ${stakeName(hand.raise_to)}`
    text = `${table.duo(otherSide(hand.raise_by!))} vão aceitar?`
  } else if (hand.kind === 'iron') {
    tone = 'canario'
    title = 'Mão de ferro'
    text = 'Onze a onze, sem truco. Quem ganhar esta leva a partida.'
  } else if (hand.kind === 'eleven') {
    tone = 'canario'
    title = 'Mão de onze'
    text = hand.eleven_accepted ? `${table.duo(hand.eleven_side!)} foram para o jogo valendo 3.` : `${table.duo(hand.eleven_side!)} vão jogar ou correr?`
  }
  return (
    <div className="flex min-h-14 flex-col justify-center text-center" role="status">
      <p className={cn('type-display text-[1.5rem]', tone === 'copas' && 'text-copas-light', tone === 'canario' && 'text-canary')}>{title}</p>
      <p className="mt-1.5 text-[0.95rem] text-fog">{text}</p>
    </div>
  )
}
