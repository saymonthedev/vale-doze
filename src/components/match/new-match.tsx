'use client'

import { DiceFiveIcon, ShuffleAngularIcon } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useLayoutEffect, useMemo, useRef, useState, type SubmitEvent } from 'react'
import { toast } from 'sonner'
import { SuitIcon } from '@/components/brand/suit'
import { useMembersOnline } from '@/components/group/presence'
import { PlayerAvatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { Field } from '@/components/ui/field'
import { cn } from '@/lib/cn'
import { errorMessage } from '@/lib/errors'
import { shortName, plural } from '@/lib/format'
import { createClient } from '@/lib/supabase/client'
import type { LiveMatch, Member } from '@/lib/types'
import { SIDE_SUIT } from './score-card'

type Seats = (string | null)[]

// Vista de cima, andando para a direita de quem está sentado: embaixo, direita, em cima, esquerda.
const SEAT_SPOTS = ['bottom-0 left-1/2 -translate-x-1/2', 'right-0 top-1/2 -translate-y-1/2', 'top-0 left-1/2 -translate-x-1/2', 'left-0 top-1/2 -translate-y-1/2']
/** Ordem de preenchimento: fecha uma dupla, depois a outra. */
const FILL_ORDER = [0, 2, 1, 3]

const sideOf = (seat: number) => (seat % 2 === 0 ? 'A' : 'B')
const randomSeat = () => Math.floor(Math.random() * 4)

function shuffled<T>(items: T[]) {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[other]] = [copy[other], copy[index]]
  }
  return copy
}

export function NewMatch({ groupId, members, live, viewerId, initialSeats }: { groupId: string; members: Member[]; live: LiveMatch[]; viewerId: string; initialSeats: Seats }) {
  const router = useRouter()
  const people = useMembersOnline(groupId, members)
  const byId = useMemo(() => new Map(people.map((member) => [member.id, member])), [people])
  const busy = useMemo(() => new Map(live.flatMap((match) => match.players.map((player) => [player.id, match.id] as const))), [live])

  const [chosen, setChosen] = useState<Seats>(initialSeats)
  const [aim, setAim] = useState<number | null>(null)
  const [dealer, setDealer] = useState<number | null>(null)
  const [name, setName] = useState('')
  const [search, setSearch] = useState('')
  const [failure, setFailure] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)
  const token = useRef<string | null>(null)
  const opened = useRef(false)

  // Alguém escolhido pode ter entrado em outra partida enquanto esta era montada.
  const seats = chosen.map((id) => (id && byId.has(id) && !busy.has(id) ? id : null))
  const taken = seats.filter(Boolean).length
  const full = taken === 4
  const next = aim !== null && !seats[aim] ? aim : (FILL_ORDER.find((seat) => !seats[seat]) ?? null)

  // A tela segue montada depois que a partida começa: na volta, vem limpa.
  useLayoutEffect(
    () => () => {
      if (!opened.current) return
      opened.current = false
      token.current = null
      setChosen([viewerId, null, null, null])
      setAim(null)
      setDealer(null)
      setName('')
      setSearch('')
      setOpening(false)
    },
    [viewerId],
  )

  function change(update: Seats) {
    setChosen(update)
    setFailure(null)
    // Com os quatro escolhidos, já fica sorteado quem dá as cartas. Dá para trocar.
    if (update.every(Boolean)) setDealer((current) => current ?? randomSeat())
  }

  function toggle(member: Member) {
    const match = busy.get(member.id)
    if (match) {
      toast(`${member.display_name} já está jogando`, {
        description: 'Dá para chamar quando a partida acabar.',
        action: { label: 'Assistir', onClick: () => router.push(`/partida/${match}`) },
      })
      return
    }
    const seat = seats.indexOf(member.id)
    if (seat >= 0) return clear(seat)
    if (next === null) {
      toast('Já são quatro', { description: 'Para trocar, primeiro toque em quem vai sair.' })
      return
    }
    setAim(null)
    change(seats.map((id, index) => (index === next ? member.id : id)))
  }

  function clear(seat: number) {
    setAim(seat)
    change(seats.map((id, index) => (index === seat ? null : id)))
  }

  async function open(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!full) return
    setOpening(true)
    setFailure(null)
    // O mesmo pedido, repetido por queda de conexão, não cria duas partidas.
    token.current ??= crypto.randomUUID()
    const { data, error } = await createClient().rpc('create_match', {
      p_group_id: groupId,
      p_seats: seats as string[],
      p_name: name.trim() || undefined,
      p_dealer: dealer ?? randomSeat(),
      p_client_token: token.current,
    })
    if (error) {
      setOpening(false)
      setFailure(errorMessage(error))
      router.refresh()
      return
    }
    opened.current = true
    router.push(`/partida/${(data as { id: string }).id}`)
  }

  const listed = people
    .filter((member) => `${member.display_name} ${member.tag}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort(
      (a, b) =>
        Number(busy.has(a.id)) - Number(busy.has(b.id)) || Number(b.online) - Number(a.online) || a.display_name.localeCompare(b.display_name, 'pt-BR'),
    )

  return (
    <form onSubmit={open} noValidate data-tela-cheia className="grid grid-cols-1 gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <div className="min-w-0 lg:sticky lg:top-10 lg:self-start">
        <Table seats={seats} byId={byId} next={next} dealer={full ? dealer : null} onSeat={(seat) => (seats[seat] ? clear(seat) : setAim(seat))}>
          {full ? (
            <button
              type="button"
              onClick={() => change(shuffled(seats))}
              className="grid size-[5.4rem] place-items-center rounded-full bg-ivory text-ink shadow-[0_4px_0_var(--color-ivory-300),0_14px_24px_-10px_rgb(0_0_0/.7)] transition-transform active:translate-y-1 active:shadow-none"
            >
              <span className="flex flex-col items-center">
                <ShuffleAngularIcon weight="bold" className="text-2xl" aria-hidden="true" />
                <span className="mt-0.5 max-w-[4rem] type-label text-[0.78rem] leading-[1.05]">Sortear duplas</span>
              </span>
            </button>
          ) : (
            <span className="text-center">
              <span className="block type-display text-[2.6rem] tabular">{taken}/4</span>
              <span className="text-sm text-fog">escolhidos</span>
            </span>
          )}
        </Table>
      </div>

      <div className="min-w-0">
        <fieldset className="min-w-0">
          <legend className="type-display text-[1.6rem]">Quem vai jogar</legend>
          <p className="mt-1.5 text-[0.95rem] text-fog">Quem fica de frente forma dupla. Não precisa estar online.</p>
          {members.length > 12 && (
            <Field label="Procurar no grupo" type="search" autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} className="mt-4 -mb-2" />
          )}
          <ul className="mt-4 grid grid-cols-4 gap-x-1.5 gap-y-3 sm:grid-cols-5 xl:grid-cols-6">
            {listed.map((member) => {
              const seat = seats.indexOf(member.id)
              return <Pick key={member.id} member={member} seat={seat} playing={busy.has(member.id)} you={member.id === viewerId} onPick={() => toggle(member)} />
            })}
          </ul>
        </fieldset>

        {full && (
          <fieldset className="mt-8 animate-chegar">
            <legend className="type-display text-[1.6rem]">Quem dá as cartas?</legend>
            <p className="mt-1.5 text-[0.95rem] text-fog">
              Quem dá as cartas é o pé.{' '}
              {dealer !== null && (
                <>
                  <strong className="type-label text-canary">{shortName(byId.get(seats[(dealer + 1) % 4]!)!.display_name)}</strong>, à direita, é o mão e começa.
                </>
              )}
            </p>
            <div className="mt-4 grid grid-cols-5 gap-1.5">
              {seats.map((id, seat) => {
                const member = byId.get(id!)!
                return (
                  <label
                    key={seat}
                    className="relative flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 text-center transition-colors hover:bg-ivory/5 has-checked:bg-felt-700 has-focus-visible:outline-2 has-focus-visible:outline-canary"
                  >
                    <input type="radio" name="pe" checked={dealer === seat} onChange={() => setDealer(seat)} className="absolute inset-0 cursor-pointer appearance-none opacity-0" />
                    <PlayerAvatar player={member} className={cn('size-12 transition-opacity', dealer !== seat && 'opacity-60')} />
                    <span className="w-full truncate text-sm">{shortName(member.display_name)}</span>
                  </label>
                )
              })}
              <button type="button" onClick={() => setDealer((current) => ((current ?? 0) + 1 + Math.floor(Math.random() * 3)) % 4)} className="flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 transition-colors hover:bg-ivory/5">
                <span className="grid size-12 place-items-center rounded-full bg-felt-700 text-2xl">
                  <DiceFiveIcon weight="fill" aria-hidden="true" />
                </span>
                <span className="text-sm">Sortear</span>
              </button>
            </div>
          </fieldset>
        )}

        <Field
          label="Nome da partida"
          optional
          maxLength={40}
          autoComplete="off"
          placeholder="Final de sexta"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="mt-8"
        />

        {failure && <Notice className="mt-2">{failure}</Notice>}
      </div>
      <div className="sticky bottom-0 z-10 -mx-4 bg-felt-900 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] before:absolute before:inset-x-0 before:bottom-full before:h-8 before:bg-linear-to-t before:from-felt-900 before:to-felt-900/0 sm:-mx-6 sm:px-6 lg:static lg:col-start-2 lg:mx-0 lg:bg-transparent lg:px-0 lg:pt-0 lg:before:hidden">
        <Button type="submit" look="truco" size="lg" disabled={!full} loading={opening} className="w-full lg:w-auto lg:min-w-60">
          {full ? 'Começar partida' : `Falta${4 - taken === 1 ? '' : 'm'} ${plural(4 - taken, 'pessoa', 'pessoas')}`}
        </Button>
      </div>
    </form>
  )
}

function Table({
  seats,
  byId,
  next,
  dealer,
  onSeat,
  children,
}: {
  seats: Seats
  byId: Map<string, Member>
  next: number | null
  dealer: number | null
  onSeat: (seat: number) => void
  children: React.ReactNode
}) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[21rem] lg:max-w-none">
      <div className="absolute inset-[14%] rounded-[34%] bg-linear-to-b from-felt-600 to-felt-700 shadow-[0_0_0_10px_#3b2616,0_0_0_12px_#24160b,0_26px_44px_-16px_rgb(0_0_0/.85)]">
        <span className="absolute inset-3 rounded-[31%] shadow-[inset_0_0_0_1px_rgb(251_247_236/.18)]" aria-hidden="true" />
      </div>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
      {seats.map((id, seat) => {
        const member = id ? byId.get(id) : null
        const side = sideOf(seat)
        const role = dealer === null ? null : seat === dealer ? 'Pé' : seat === (dealer + 1) % 4 ? 'Mão' : null
        return (
          <button
            key={seat}
            type="button"
            onClick={() => onSeat(seat)}
            aria-label={member ? `Tirar ${member.display_name}` : `${next === seat ? 'Escolha' : 'Vazio'}: lugar na dupla de ${SIDE_SUIT[side]}`}
            className={cn('absolute flex w-[31%] flex-col items-center gap-1 rounded-2xl', SEAT_SPOTS[seat])}
          >
            {member ? (
              <span key={member.id} className="relative block animate-ficha">
                <PlayerAvatar player={member} className={cn('size-[4.4rem] rounded-full ring-4 lg:size-20', side === 'A' ? 'ring-copas' : 'ring-ivory')} />
                <SuitBadge side={side} className="absolute -right-1 -bottom-0.5" />
                {role && <RoleTag role={role} className="absolute -top-1.5 -left-3" />}
              </span>
            ) : (
              <span
                className={cn(
                  'grid size-[4.4rem] place-items-center rounded-full border-[3px] border-dashed bg-felt-950/60 transition-colors lg:size-20',
                  next === seat ? 'border-canary text-canary' : side === 'A' ? 'border-copas/60 text-copas/80' : 'border-ivory/35 text-ivory/50',
                )}
              >
                <SuitIcon suit={SIDE_SUIT[side]} className={cn('size-7', next === seat && 'animate-pulso')} />
              </span>
            )}
            <span className={cn('max-w-full truncate rounded-full bg-felt-950/75 px-2.5 py-0.5 text-sm', !member && (next === seat ? 'text-canary' : 'text-fog-dim'))}>
              {member ? shortName(member.display_name) : next === seat ? 'Escolha' : 'Vazio'}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function RoleTag({ role, className }: { role: 'Mão' | 'Pé'; className?: string }) {
  return (
    <span
      className={cn(
        'inline-block rounded-md px-1.5 py-0.5 type-label text-[0.8rem] leading-tight',
        role === 'Mão' ? 'bg-canary text-ink' : 'bg-felt-950 text-ivory shadow-[inset_0_0_0_1.5px_rgb(251_247_236/.55)]',
        className,
      )}
    >
      {role}
    </span>
  )
}

function SuitBadge({ side, className }: { side: 'A' | 'B'; className?: string }) {
  return (
    <span className={cn('grid size-6.5 place-items-center rounded-full ring-2 ring-felt-900', side === 'A' ? 'bg-copas text-ivory' : 'bg-ivory text-ink', className)} aria-hidden="true">
      <SuitIcon suit={SIDE_SUIT[side]} className="size-3.5" />
    </span>
  )
}

function Pick({ member, seat, playing, you, onPick }: { member: Member; seat: number; playing: boolean; you: boolean; onPick: () => void }) {
  const seated = seat >= 0
  const side = sideOf(seat)
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        aria-pressed={seated}
        className={cn('flex w-full flex-col items-center gap-1.5 rounded-2xl px-1 py-2 text-center transition-[background-color,transform] active:scale-95', seated ? 'bg-felt-700' : 'hover:bg-ivory/5')}
      >
        <span className="relative">
          <PlayerAvatar player={member} online={seated ? undefined : member.online} className={cn('size-15 rounded-full transition-shadow', playing && 'opacity-55 grayscale', seated && (side === 'A' ? 'ring-3 ring-copas' : 'ring-3 ring-ivory'))} />
          {seated && <SuitBadge side={side} className="absolute -right-1 -bottom-1" />}
        </span>
        <span className={cn('w-full truncate text-sm leading-tight', playing && 'text-fog')}>{you ? 'Você' : shortName(member.display_name)}</span>
        {playing && <span className="-mt-1 text-xs text-copas-light">jogando</span>}
      </button>
    </li>
  )
}
