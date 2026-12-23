'use client'

import { ArrowUUpLeftIcon, ArrowsLeftRightIcon, ListBulletsIcon, MinusIcon } from '@phosphor-icons/react/dist/ssr'
import type { ReactNode } from 'react'
import { Chip, STAKE_TONES } from '@/components/brand/chip'
import { Button, Spinner } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { STAKES, lastHand, nextStake, otherSide, readHand, stakeName } from '@/lib/match/rules'
import type { Match, Side } from '@/lib/types'
import { leadName, type Table } from './seats'
import type { Marker } from './use-marker'
import type { Order } from './use-order'

/** Tudo que quem marca alcança com o polegar. A altura não muda, para a carta não pular. */
export function Controls({ match, table, order, marker }: { match: Match; table: Table; order: Order; marker: Marker }) {
  const { hand } = match
  return (
    <div className="flex h-[12.6rem] flex-col justify-end gap-2.5 deitado:h-auto deitado:justify-center">
      {hand.raise_to !== null ? (
        <RaisePanel match={match} table={table} marker={marker} />
      ) : (
        <>
          <LastHand match={match} table={table} order={order} marker={marker} />
          {hand.kind === 'eleven' && !hand.eleven_accepted ? (
            <ElevenPanel match={match} table={table} marker={marker} />
          ) : (
            <>
              <StakeRow match={match} marker={marker} />
              <div className="grid grid-cols-2 gap-3 sm:gap-5">
                <SideActions side="A" match={match} table={table} marker={marker} />
                <SideActions side="B" match={match} table={table} marker={marker} />
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}

/**
 * O que acabou de ser marcado e quem começa a próxima. Errar a dupla é o engano mais comum
 * de quem marca, por isso o conserto fica aqui, à vista, até a mão seguinte.
 */
function LastHand({ match, table, order, marker }: { match: Match; table: Table; order: Order; marker: Marker }) {
  const last = lastHand(match.hands)
  const doubt = marker.doubt === null ? null : readHand(match.hands, marker.doubt)

  if (doubt?.side) {
    return (
      <Strip
        title="O primeiro foi engano?"
        text={`+${doubt.points} ${table.duo(doubt.side)}`}
        action={
          <StripButton icon={<MinusIcon weight="bold" />} onClick={() => marker.play({ type: 'drop_hand', hand: doubt.position })}>
            Tirar
            <br />
            esse ponto
          </StripButton>
        }
      />
    )
  }

  const { kind } = match.hand
  const next = (
    <>
      {kind === 'iron' ? 'Mão de ferro' : kind === 'eleven' ? 'Mão de onze' : `Mão ${order.number}`}: <strong className="type-label text-canary">{leadName(order.dealer, table)}</strong> começa
    </>
  )
  if (!last) return <Strip title="Toque no placar de quem ganhar a mão" text={next} />
  if (!last.side) return <Strip title="Mão empatada, ninguém pontuou" text={next} />
  return (
    <Strip
      key={last.position}
      title={
        <>
          <span className={cn('mr-1.5 type-display text-[1.3rem]', last.side === 'A' ? 'text-copas-light' : 'text-ivory')}>+{last.points}</span>
          {table.duo(last.side)}
        </>
      }
      text={next}
      action={
        <StripButton icon={<ArrowsLeftRightIcon weight="bold" />} onClick={marker.swap} label={`Era da outra dupla: passar para ${table.duo(otherSide(last.side))}`}>
          Era da
          <br />
          outra dupla
        </StripButton>
      }
    />
  )
}

function Strip({ title, text, action }: { title: ReactNode; text: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex h-15 items-center gap-2.5 rounded-2xl bg-felt-950/55 pr-1.5 pl-3.5 shadow-[inset_0_0_0_1px_rgb(251_247_236/.09)]">
      <p className="min-w-0 flex-1 leading-tight" role="status">
        <span className="block truncate type-label text-[1rem]">{title}</span>
        <span className="mt-0.5 block truncate text-[0.95rem] text-fog">{text}</span>
      </p>
      {action}
    </div>
  )
}

function StripButton({ icon, label, onClick, children }: { icon: ReactNode; label?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-12 shrink-0 touch-manipulation items-center gap-2.5 rounded-xl bg-felt-600 px-3 text-left type-label text-[0.88rem] leading-[1.15] transition-colors hover:bg-felt-500 active:bg-felt-700"
    >
      <span className="text-xl" aria-hidden="true">
        {icon}
      </span>
      <span>{children}</span>
    </button>
  )
}

/** Quanto vale a mão em jogo. Tocar numa ficha muda o valor sem precisar dizer quem pediu. */
function StakeRow({ match, marker }: { match: Match; marker: Marker }) {
  const { hand, options } = match
  if (hand.kind !== 'normal') {
    return (
      <p className="flex h-14 flex-col justify-center text-center leading-tight">
        <span className="type-label text-[1.05rem] text-canary">
          {hand.kind === 'iron' ? 'Mão de ferro' : 'Mão de onze'}, valendo {hand.stake}
        </span>
        <span className="mt-1 text-[0.98rem] text-fog">Não tem truco. Toque em quem ganhar.</span>
      </p>
    )
  }
  return (
    <div className="flex h-14 items-center justify-between gap-2 sm:justify-center sm:gap-3.5 deitado:justify-between deitado:gap-1" role="group" aria-label="Quanto vale esta mão">
      <span className="type-label text-[0.95rem] leading-tight whitespace-nowrap text-fog" aria-hidden="true">
        Esta mão
        <br />
        vale
      </span>
      {STAKES.map((value) => {
        const active = hand.stake === value
        const allowed = active || options.stakes.includes(value)
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            aria-label={`${value} ${value === 1 ? 'ponto' : 'pontos'}`}
            disabled={!allowed}
            onClick={() => !active && marker.play({ type: 'set_stake', value })}
            className={cn(
              'grid size-12 place-items-center rounded-full transition-[transform,opacity] duration-150 ease-ficha active:scale-90',
              active ? 'ring-3 ring-canary' : allowed ? 'opacity-75 hover:opacity-100' : 'opacity-20',
            )}
          >
            <Chip tone={STAKE_TONES[value]} className={active ? 'size-10.5' : 'size-11'}>
              {value}
            </Chip>
          </button>
        )
      })}
    </div>
  )
}

function SideActions({ side, match, table, marker }: { side: Side; match: Match; table: Table; marker: Marker }) {
  const { hand, options } = match
  // Nas mãos sem truco o botão fica apagado, com o nome de sempre.
  const next = hand.kind === 'normal' ? (nextStake(hand.stake) ?? 12) : 3
  const canRaise = side === 'A' ? options.raise_a : options.raise_b
  const score = side === 'A' ? match.score_a : match.score_b
  return (
    <div className={cn('flex gap-2', side === 'B' && 'flex-row-reverse')}>
      <Button look="pano" className="size-14 px-0" disabled={score === 0} aria-label={`Tirar 1 ponto de ${table.duo(side)}`} onClick={() => marker.play({ type: 'remove_point', side })}>
        <span className="type-display text-[1.5rem]">−1</span>
      </Button>
      <Button
        look={side === 'A' ? 'truco' : 'carta'}
        className="h-14 min-w-0 flex-1 px-1 type-display text-[1.75rem] uppercase"
        disabled={!canRaise}
        aria-label={`${table.duo(side)} pediram ${stakeName(next)}`}
        onClick={() => marker.play({ type: 'call_raise', side })}
      >
        {stakeName(next)}!
      </Button>
    </div>
  )
}

function Choice({ look, children, hint, onClick, wide }: { look: 'carta' | 'truco' | 'pano'; children: ReactNode; hint: string; onClick: () => void; wide?: boolean }) {
  return (
    <Button look={look} onClick={onClick} className={cn('h-14 flex-col gap-0 px-2 text-[1.08rem] leading-tight', wide && 'col-span-2')}>
      {children}
      <span className="max-w-full truncate text-[0.88rem] font-normal opacity-80">{hint}</span>
    </Button>
  )
}

function RaisePanel({ match, table, marker }: { match: Match; table: Table; marker: Marker }) {
  const { hand, options } = match
  const by = hand.raise_by!
  const to = hand.raise_to!
  const higher = nextStake(to)
  return (
    <div className="animate-chegar">
      <p className="mb-3 text-center" role="status">
        <span className="block type-display text-[1.9rem] text-copas-light uppercase">{stakeName(to)}!</span>
        <span className="mt-1.5 block truncate text-[1.02rem]">{table.duo(otherSide(by))} aceitam?</span>
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        <Choice look="carta" wide={!options.counter_raise} hint={`a mão vale ${to}`} onClick={() => marker.play({ type: 'accept_raise' })}>
          Aceitaram
        </Choice>
        {options.counter_raise && higher && (
          <Choice look="truco" hint={`e se aceitarem, vale ${higher}`} onClick={() => marker.play({ type: 'counter_raise' })}>
            Pediram {stakeName(higher)}
          </Choice>
        )}
        <Choice look="pano" wide hint={`+${hand.stake} para ${table.duo(by)}`} onClick={() => marker.play({ type: 'fold_raise' })}>
          Correram
        </Choice>
      </div>
    </div>
  )
}

function ElevenPanel({ match, table, marker }: { match: Match; table: Table; marker: Marker }) {
  const side = match.hand.eleven_side!
  return (
    <div className="h-[7.625rem]">
      <p className="flex h-15 flex-col justify-center text-center leading-tight" role="status">
        <span className="type-display text-[1.45rem] text-canary">Mão de onze</span>
        <span className="mt-1 truncate text-[0.98rem] text-fog">{table.duo(side)} vão jogar?</span>
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        <Choice look="carta" hint="a mão vale 3" onClick={() => marker.play({ type: 'play_eleven' })}>
          Vão jogar
        </Choice>
        <Choice look="pano" hint={`+1 para ${table.duo(otherSide(side))}`} onClick={() => marker.play({ type: 'fold_eleven' })}>
          Correram
        </Choice>
      </div>
    </div>
  )
}

export function BottomTools({ match, undoing, onUndo, onHistory }: { match: Match; undoing: boolean; onUndo: () => void; onHistory: () => void }) {
  const tool =
    'flex h-12 flex-1 items-center justify-center gap-2.5 rounded-xl type-label text-[1rem] text-fog transition-colors hover:bg-ivory/7 hover:text-ivory disabled:pointer-events-none disabled:opacity-35'
  return (
    <div className="flex gap-1.5 border-t border-ivory/10 pt-1.5">
      <button type="button" className={tool} disabled={!match.options.undo || undoing} onClick={onUndo}>
        {undoing ? <Spinner className="text-xl" /> : <ArrowUUpLeftIcon weight="bold" className="text-xl" aria-hidden="true" />}
        Desfazer
      </button>
      <button type="button" className={cn(tool, 'lg:hidden')} onClick={onHistory}>
        <ListBulletsIcon weight="bold" className="text-xl" aria-hidden="true" />
        Histórico
      </button>
    </div>
  )
}
