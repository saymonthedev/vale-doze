'use client'

import { MinusIcon, PlusIcon } from '@phosphor-icons/react/dist/ssr'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { SuitIcon } from '@/components/brand/suit'
import { RoleTag } from '@/components/match/match-table'
import { SIDE_SUIT } from '@/components/match/score-card'
import { PlayerAvatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { Field } from '@/components/ui/field'
import { Sheet, useFreshStart } from '@/components/ui/sheet'
import { cn } from '@/lib/cn'
import { errorMessage } from '@/lib/errors'
import { shortName } from '@/lib/format'
import { handOutcome, type Action } from '@/lib/match/rules'
import type { RoomStore } from '@/lib/match/room-store'
import { createClient } from '@/lib/supabase/client'
import type { Match, Member, RoomUpdate, Side, Trick } from '@/lib/types'
import type { Table } from './seats'
import { finalScore, type Marker } from './use-marker'

type SheetProps = { open: boolean; onOpenChange: (open: boolean) => void }

/** Doze não volta: antes de encerrar, uma última olhada no placar. */
export function ClosingSheet({ match, table, marker }: { match: Match; table: Table; marker: Marker }) {
  const result = marker.closing ? finalScore(match, marker.closing) : null
  // Segura o conteúdo enquanto a folha desce.
  const [shown, setShown] = useState(result)
  if (result && result.winner !== shown?.winner) setShown(result)
  if (result && result.losers !== shown?.losers) setShown(result)
  return (
    <Sheet
      open={marker.closing !== null}
      // Quem soma de 1 em 1 pode vir com mais um toque: ele não fecha a pergunta.
      dismissible={false}
      onOpenChange={(open) => !open && marker.cancelClosing()}
      title="Doze! Fechar a partida?"
      description={shown && `${table.duo(shown.winner)} vencem por 12 a ${shown.losers}. Depois de fechar, só o líder ou um admin do grupo corrige.`}
      footer={
        <>
          <Button look="pano" size="lg" onClick={marker.cancelClosing}>
            Ainda não
          </Button>
          <Button look="canario" size="lg" onClick={marker.confirmClosing}>
            Fechar partida
          </Button>
        </>
      }
    />
  )
}

/** Quem dá as cartas nesta mão. O mão é sempre a pessoa à direita. */
export function DealerSheet({ open, onOpenChange, match, table, onPick }: SheetProps & { match: Match; table: Table; onPick: (action: Action) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Quem está dando as cartas?" description="Quem dá as cartas é o pé. A pessoa à direita é o mão e começa. A cada mão, a ordem gira sozinha.">
      <ul className="grid gap-1.5 pb-1">
        {table.seats.map((player) => {
          const dealer = player.seat === match.hand.dealer
          const lead = table.seats[(player.seat + 1) % 4]
          return (
            <li key={player.id}>
              <button
                type="button"
                aria-pressed={dealer}
                onClick={() => {
                  if (!dealer) onPick({ type: 'set_dealer', seat: player.seat })
                  onOpenChange(false)
                }}
                className={cn('flex w-full items-center gap-3.5 rounded-2xl px-3 py-2.5 text-left transition-colors', dealer ? 'bg-felt-600' : 'hover:bg-ivory/7')}
              >
                <PlayerAvatar player={player} className="size-12" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate type-label text-[1.05rem]">{player.display_name}</span>
                  <span className="block truncate text-[0.92rem] text-fog">{shortName(lead.display_name)} começa</span>
                </span>
                {dealer && <RoleTag role="Pé" />}
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}

/** Melhor de três: quem ganhou cada rodada. Quando a mão se decide, ela fecha sozinha. */
export function TricksSheet({ open, onOpenChange, match, table, onPlay }: SheetProps & { match: Match; table: Table; onPlay: (action: Action) => void }) {
  const { tricks } = match.hand
  const worth = match.hand.kind === 'eleven' ? 3 : match.hand.stake

  function play(side: Side | null) {
    const decided = handOutcome([...tricks, side ?? 'E'] as Trick[]) !== null
    onPlay({ type: 'trick', side })
    if (decided) onOpenChange(false)
  }

  const option = (side: Side | null, label: string) => (
    <button
      type="button"
      onClick={() => play(side)}
      className={cn(
        'flex h-24 min-w-0 flex-col items-center justify-center gap-2 rounded-2xl px-2 text-center transition-transform active:scale-95',
        side === 'A' ? 'bg-copas text-ivory' : side === 'B' ? 'bg-ivory text-ink' : 'bg-felt-600 text-ivory',
      )}
    >
      {side ? <SuitIcon suit={SIDE_SUIT[side]} className="size-7" /> : <span className="type-display text-[1.75rem]">=</span>}
      <span className="line-clamp-2 type-label text-sm leading-tight">{label}</span>
    </button>
  )

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={`${tricks.length + 1}ª rodada`}
      description={`Quem ganhou esta rodada? A mão vale ${worth} e fecha sozinha quando alguém fizer duas.`}
    >
      <ol className="mb-5 flex justify-center gap-3" aria-label="Rodadas desta mão">
        {[0, 1, 2].map((index) => {
          const trick = tricks[index]
          return (
            <li
              key={index}
              aria-label={`${index + 1}ª: ${trick === undefined ? 'por jogar' : trick === 'E' ? 'empatou' : table.duo(trick)}`}
              className={cn(
                'grid aspect-[5/7] w-14 place-items-center rounded-lg',
                trick === undefined ? 'border-2 border-dashed border-ivory/25' : trick === 'E' ? 'bg-felt-600' : 'animate-ficha bg-ivory shadow-card',
                index === tricks.length && 'border-canary',
              )}
            >
              {trick === 'E' ? <span className="type-display text-2xl">=</span> : trick && <SuitIcon suit={SIDE_SUIT[trick]} className={cn('size-7', trick === 'A' ? 'text-copas' : 'text-ink')} />}
            </li>
          )
        })}
      </ol>
      <div className="grid grid-cols-3 gap-2.5">
        {option('A', table.duo('A'))}
        {option(null, 'Empatou')}
        {option('B', table.duo('B'))}
      </div>
      <Button
        look="liso"
        className="mt-3 w-full"
        onClick={() => {
          onPlay({ type: 'tie_hand' })
          onOpenChange(false)
        }}
      >
        As três empataram
      </Button>
    </Sheet>
  )
}

/** Corrige o placar inteiro de uma vez. Fica registrado no histórico. */
export function ScoreSheet({ open, onOpenChange, match, table, onSave }: SheetProps & { match: Match; table: Table; onSave: (action: Action) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Corrigir o placar todo" description="Se foi só uma mão, é mais fácil corrigir pelo histórico. O mão e o pé continuam como estão.">
      <ScoreForm match={match} table={table} onSave={onSave} onDone={() => onOpenChange(false)} />
    </Sheet>
  )
}

function ScoreForm({ match, table, onSave, onDone }: { match: Match; table: Table; onSave: (action: Action) => void; onDone: () => void }) {
  const [score, setScore] = useState({ a: match.score_a, b: match.score_b })
  const same = score.a === match.score_a && score.b === match.score_b
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <ScoreStepper label={table.duo('A')} value={score.a} max={11} onChange={(a) => setScore({ ...score, a })} />
        <ScoreStepper label={table.duo('B')} value={score.b} max={11} onChange={(b) => setScore({ ...score, b })} />
      </div>
      <Button
        size="lg"
        className="mt-6 mb-1 w-full"
        disabled={same}
        onClick={() => {
          onSave({ type: 'set_score', ...score })
          onDone()
        }}
      >
        Salvar placar
      </Button>
    </>
  )
}

export function ScoreStepper({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (value: number) => void }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2.5" role="group" aria-label={label}>
      <p className="line-clamp-2 min-h-10 text-center text-[0.95rem] leading-tight text-fog">{label}</p>
      <output className="type-display text-[4.5rem] tabular">{value}</output>
      <div className="flex gap-2">
        <Button look="pano" size="lg" className="w-14 px-0" aria-label="Menos 1" disabled={value <= 0} onClick={() => onChange(value - 1)}>
          <MinusIcon weight="bold" className="text-xl" />
        </Button>
        <Button look="pano" size="lg" className="w-14 px-0" aria-label="Mais 1" disabled={value >= max} onClick={() => onChange(value + 1)}>
          <PlusIcon weight="bold" className="text-xl" />
        </Button>
      </div>
    </div>
  )
}

/** Passa o placar para outra pessoa do grupo. Quem está online aparece primeiro. */
export function PassSheet({ open, onOpenChange, match, members, online, store }: SheetProps & { match: Match; members: Member[]; online: Set<string>; store: RoomStore }) {
  const [busy, setBusy] = useState<string | null>(null)
  const people = members
    .filter((member) => member.id !== match.scorer_id)
    .sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)) || a.display_name.localeCompare(b.display_name, 'pt-BR'))

  async function pass(member: Member) {
    setBusy(member.id)
    const { data, error } = await createClient().rpc('pass_scoring', { p_match_id: match.id, p_user_id: member.id })
    setBusy(null)
    if (error) {
      toast.error(errorMessage(error))
      return
    }
    store.absorb(data as unknown as RoomUpdate)
    onOpenChange(false)
    toast.success(`${member.display_name} está marcando agora.`)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Passar a marcação" description="Só uma pessoa marca por vez. Você passa a assistir.">
      <ul className="grid gap-1 pb-1">
        {people.map((member) => (
          <li key={member.id}>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => pass(member)}
              className="flex w-full items-center gap-3.5 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-ivory/7 disabled:opacity-50"
            >
              <PlayerAvatar player={member} online={online.has(member.id)} className="size-11" />
              <span className="min-w-0 flex-1 truncate type-label text-[1.02rem]">{member.display_name}</span>
              <span className={cn('text-sm', online.has(member.id) ? 'text-online' : 'text-fog-dim')}>{online.has(member.id) ? 'online' : 'offline'}</span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}

export function CancelSheet({ open, onOpenChange, match, store }: SheetProps & { match: Match; store: RoomStore }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  useFreshStart(open, () => {
    setReason('')
    setFailure(null)
  })

  async function cancel() {
    setBusy(true)
    setFailure(null)
    const { data, error } = await createClient().rpc('cancel_match', { p_match_id: match.id, p_reason: reason.trim() || undefined })
    setBusy(false)
    if (error) {
      setFailure(errorMessage(error))
      return
    }
    store.absorb(data as unknown as RoomUpdate)
    onOpenChange(false)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Cancelar a partida?"
      description="Ela não conta para o ranking e os quatro ficam livres para outra partida. Não dá para voltar atrás."
      footer={
        <>
          <Button look="pano" size="lg" onClick={() => onOpenChange(false)}>
            Continuar jogando
          </Button>
          <Button look="truco" size="lg" loading={busy} onClick={cancel}>
            Cancelar partida
          </Button>
        </>
      }
    >
      <Field label="Motivo" optional maxLength={200} autoComplete="off" value={reason} onChange={(event) => setReason(event.target.value)} />
      {failure && <Notice>{failure}</Notice>}
    </Sheet>
  )
}

export function MenuSheet({ open, onOpenChange, items }: SheetProps & { items: { icon: ReactNode; label: string; hint?: string; danger?: boolean; onClick: () => void }[] }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Opções da partida">
      <div className="flex flex-col gap-1 pb-1">
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => {
              onOpenChange(false)
              item.onClick()
            }}
            className={cn('-mx-2 flex min-h-14 items-center gap-4 rounded-xl px-3 text-left transition-colors hover:bg-ivory/7', item.danger && 'text-copas-light')}
          >
            <span className="text-2xl">{item.icon}</span>
            <span>
              <span className="block type-label text-[1.02rem]">{item.label}</span>
              {item.hint && <span className="block text-sm text-fog">{item.hint}</span>}
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
