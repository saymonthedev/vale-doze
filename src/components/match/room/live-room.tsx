'use client'

import { ArrowLeftIcon, CardsIcon, CardsThreeIcon, CloudSlashIcon, DotsThreeVerticalIcon, HandshakeIcon, ListBulletsIcon, PencilSimpleIcon, UserSwitchIcon, XCircleIcon } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { useState } from 'react'
import { AvatarStack } from '@/components/ui/avatar'
import { IconButton } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { cn } from '@/lib/cn'
import { plural } from '@/lib/format'
import type { RoomState, RoomStore } from '@/lib/match/room-store'
import type { TimelineEntry } from '@/lib/match/timeline'
import { isAdmin, type Member } from '@/lib/types'
import { Board } from './board'
import { BottomTools, Controls } from './controls'
import { FixHandSheet } from './fix-hand'
import { History } from './history'
import { CancelSheet, ClosingSheet, DealerSheet, MenuSheet, PassSheet, ScoreSheet, TricksSheet } from './sheets'
import type { Table } from './seats'
import { useMarker } from './use-marker'
import { useOrder } from './use-order'
import { Watching } from './watching'

type Panel = 'menu' | 'pe' | 'rodadas' | 'placar' | 'passar' | 'cancelar' | 'historico'

/** Depois desse tempo parada, qualquer pessoa que joga pode encerrar uma partida esquecida. */
const ABANDONED_MS = 2 * 60 * 60 * 1000

export function LiveRoom({
  state,
  store,
  table,
  entries,
  members,
  viewerId,
  groupHref,
  groupName,
}: {
  state: RoomState
  store: RoomStore
  table: Table
  /** Do lance mais novo para o mais antigo. */
  entries: TimelineEntry[]
  members: Member[]
  viewerId: string
  groupHref: string
  groupName: string
}) {
  const { match, role } = state
  const marker = useMarker(store, match)
  const order = useOrder(match)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [fixing, setFixing] = useState<TimelineEntry | null>(null)
  const [abandoned, setAbandoned] = useState(false)
  const show = (name: Panel) => (open: boolean) => setPanel(open ? name : null)

  const scoring = match.scorer_id === viewerId
  const seated = table.seats.some((player) => player.id === viewerId)
  const canCancel = scoring || match.leader_id === viewerId || isAdmin(role) || (seated && abandoned)
  const canClaim = seated || match.leader_id === viewerId || isAdmin(role)
  const online = new Set(state.watchers)
  // Antes de o canal responder ninguém aparece, nem quem está olhando: ainda não é ausência.
  const scorerAway = online.size > 0 && !online.has(match.scorer_id)
  const audience = state.watchers.filter((id) => id !== viewerId && id !== match.scorer_id).map(table.person)

  function openMenu() {
    const last = state.events.at(-1)
    setAbandoned(last !== undefined && Date.now() - Date.parse(last.created_at) > ABANDONED_MS)
    setPanel('menu')
  }

  function fix(entry: TimelineEntry) {
    setPanel(null)
    setFixing(entry)
  }

  const items = [
    ...(scoring
      ? [
          { icon: <CardsThreeIcon weight="bold" />, label: 'Mudar quem dá as cartas', hint: 'Acerta o mão e o pé', onClick: () => setPanel('pe') },
          ...(match.options.win_hand
            ? [
                { icon: <HandshakeIcon weight="bold" />, label: 'A mão empatou', hint: 'Ninguém pontua e as cartas passam', onClick: () => marker.play({ type: 'tie_hand' }) },
                { icon: <CardsIcon weight="bold" />, label: 'Marcar rodada por rodada', hint: 'O app diz quem ganhou, até com empate', onClick: () => setPanel('rodadas') },
              ]
            : []),
          { icon: <PencilSimpleIcon weight="bold" />, label: 'Corrigir o placar todo', hint: 'Digite os pontos de cada dupla', onClick: () => setPanel('placar') },
          { icon: <UserSwitchIcon weight="bold" />, label: 'Passar a marcação', hint: 'Outra pessoa marca e você assiste', onClick: () => setPanel('passar') },
        ]
      : [{ icon: <ListBulletsIcon weight="bold" />, label: 'Ver histórico', onClick: () => setPanel('historico') }]),
    ...(canCancel ? [{ icon: <XCircleIcon weight="bold" />, label: 'Cancelar partida', hint: 'Não conta para o ranking', danger: true, onClick: () => setPanel('cancelar') }] : []),
  ]

  return (
    <div className="w-full lg:grid lg:h-dvh lg:grid-cols-[minmax(0,1fr)_24rem]">
      <main
        className={cn(
          'mx-auto flex w-full max-w-5xl flex-col px-4 pt-[env(safe-area-inset-top)] pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:h-dvh lg:pb-6',
          scoring ? 'h-dvh overflow-hidden' : 'min-h-dvh lg:min-h-0',
        )}
      >
        <header className="flex h-14 shrink-0 items-center gap-1.5 lg:h-20">
          <Link href={groupHref} aria-label={`Voltar para ${groupName}`} className="-ml-2.5 grid size-11 shrink-0 place-items-center rounded-full text-[1.35rem] text-fog transition-colors hover:bg-ivory/8 hover:text-ivory">
            <ArrowLeftIcon weight="bold" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate type-label text-[1.05rem] leading-tight lg:text-[1.3rem]">{match.name ?? `Partida ${match.number}`}</h1>
            <p className="truncate text-[0.85rem] leading-tight text-fog lg:text-[0.95rem]">{groupName}</p>
          </div>
          {audience.length > 0 && (
            <button type="button" onClick={() => setPanel(scoring ? 'passar' : 'historico')} aria-label={`${plural(audience.length, 'pessoa assistindo', 'pessoas assistindo')}`} className="rounded-full p-1">
              <AvatarStack players={audience} max={3} size="size-7" />
            </button>
          )}
          <IconButton label="Opções da partida" className="-mr-2.5" onClick={openMenu}>
            <DotsThreeVerticalIcon weight="bold" />
          </IconButton>
        </header>

        {state.offline && (
          <p role="status" className="mb-2 flex shrink-0 items-center gap-2.5 rounded-xl bg-canary/14 px-3.5 py-2 text-[0.92rem] text-[#fbe3a0]">
            <CloudSlashIcon weight="bold" className="shrink-0 text-lg" aria-hidden="true" />
            {scoring ? 'Sem internet. Pode marcar: os pontos seguem quando voltar.' : 'Sem internet. O placar volta a andar quando ela voltar.'}
          </p>
        )}

        <div className={cn('flex min-h-0 flex-1 flex-col', scoring && 'deitado:grid deitado:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] deitado:gap-x-6')}>
          <Board
            match={match}
            table={table}
            order={order}
            onTap={scoring ? marker.tap : undefined}
            onRole={scoring ? () => setPanel('pe') : undefined}
            className={cn('pt-1', scoring ? 'flex-1 pb-3' : 'h-[min(58dvh,30rem)] shrink-0 pb-5 lg:h-auto lg:max-h-[46rem] lg:flex-1')}
          />
          {scoring ? (
            <div className="flex shrink-0 flex-col gap-2.5 deitado:min-h-0 deitado:justify-between">
              <Controls match={match} table={table} order={order} marker={marker} />
              <BottomTools match={match} undoing={state.undoing} onUndo={() => marker.play({ type: 'undo' })} onHistory={() => setPanel('historico')} />
            </div>
          ) : (
            <Watching match={match} table={table} order={order} entries={entries} scorerAway={scorerAway} scorerOnline={state.scorerOnline} canClaim={canClaim} store={store} onHistory={() => setPanel('historico')} />
          )}
        </div>
      </main>

      <aside className="hidden min-h-0 flex-col border-l border-ivory/10 bg-felt-950/35 lg:flex">
        <h2 className="px-6 pt-7 pb-3 type-display text-[1.6rem]">Histórico</h2>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8">
          <History entries={entries} onFix={scoring ? fix : undefined} />
        </div>
      </aside>

      <MenuSheet open={panel === 'menu'} onOpenChange={(open) => setPanel((current) => (open ? 'menu' : current === 'menu' ? null : current))} items={items} />
      <Sheet
        open={panel === 'historico'}
        onOpenChange={show('historico')}
        title="Histórico"
        description={scoring && match.hands.length > 0 ? 'Marcou errado? Toque no lápis para corrigir a mão.' : undefined}
      >
        <History entries={entries} onFix={scoring ? fix : undefined} className="pb-2" />
      </Sheet>
      {scoring && (
        <>
          <ClosingSheet match={match} table={table} marker={marker} />
          <FixHandSheet entry={fixing} onClose={() => setFixing(null)} match={match} table={table} onPlay={marker.play} />
          <DealerSheet open={panel === 'pe'} onOpenChange={show('pe')} match={match} table={table} onPick={marker.play} />
          <TricksSheet open={panel === 'rodadas'} onOpenChange={show('rodadas')} match={match} table={table} onPlay={marker.play} />
          <ScoreSheet open={panel === 'placar'} onOpenChange={show('placar')} match={match} table={table} onSave={marker.play} />
          <PassSheet open={panel === 'passar'} onOpenChange={show('passar')} match={match} members={members} online={online} store={store} />
        </>
      )}
      <CancelSheet open={panel === 'cancelar'} onOpenChange={show('cancelar')} match={match} store={store} />
    </div>
  )
}
