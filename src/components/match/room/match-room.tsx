'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { RoomStore } from '@/lib/match/room-store'
import { buildTimeline } from '@/lib/match/timeline'
import type { Member, Room } from '@/lib/types'
import { FinishedRoom } from './finished-room'
import { LiveRoom } from './live-room'
import { readTable } from './seats'
import { useWakeLock } from './use-wake-lock'
import { Victory } from './victory'

/** A tela de uma partida, do primeiro ponto ao resumo. */
export function MatchRoom({ room, members, viewerId, groupSlug, canOpen }: { room: Room; members: Member[]; viewerId: string; groupSlug: string; canOpen: boolean }) {
  const [store] = useState(() => new RoomStore(room, (message) => toast.error(message)))
  const state = useSyncExternalStore(store.subscribe, store.get, store.get)
  useEffect(() => store.connect(viewerId), [store, viewerId])
  // A página buscou de novo: aproveita o que veio.
  useEffect(() => store.absorb(room), [store, room])

  const { match, people, events } = state
  const live = match.status === 'in_progress'
  useWakeLock(live)

  // A festa é só para quem viu a partida acabar; quem abre depois cai direto no resumo.
  const [status, setStatus] = useState(match.status)
  const [celebrating, setCelebrating] = useState(false)
  if (status !== match.status) {
    setStatus(match.status)
    setCelebrating(status === 'in_progress' && match.status === 'finished')
  }

  const table = useMemo(() => readTable({ seats: room.seats, people }, members), [room.seats, people, members])
  const entries = useMemo(() => buildTimeline(events, { side: table.duo, person: (id) => table.person(id).display_name }), [events, table])
  const newestFirst = useMemo(() => entries.toReversed(), [entries])
  const groupHref = `/grupos/${groupSlug}`
  const seats = table.seats.map((player) => player.id)

  if (state.gone) {
    return (
      <main className="grid min-h-dvh place-items-center px-4">
        <EmptyState title="Você saiu deste grupo" action={<ButtonLink href="/grupos">Ver meus grupos</ButtonLink>}>
          As partidas dele não aparecem mais para você.
        </EmptyState>
      </main>
    )
  }

  if (live) {
    return <LiveRoom state={state} store={store} table={table} entries={newestFirst} members={members} viewerId={viewerId} groupHref={groupHref} groupName={room.group.name} />
  }
  return (
    <>
      <FinishedRoom state={state} store={store} table={table} entries={entries} groupHref={groupHref} groupName={room.group.name} canOpen={canOpen} />
      {celebrating && match.winner && (
        <Victory match={match} table={table} viewerId={viewerId} canOpen={canOpen} onClose={() => setCelebrating(false)} groupHref={groupHref} newMatchHref={`${groupHref}/partidas/nova?jogadores=${seats.join(',')}`} />
      )}
    </>
  )
}
