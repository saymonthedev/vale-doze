'use client'

import { DiceFiveIcon, ShuffleAngularIcon } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type SubmitEvent } from 'react'
import { toast } from 'sonner'
import { SuitIcon } from '@/components/brand/suit'
import { useMembersOnline } from '@/components/group/presence'
import { PlayerAvatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { Field } from '@/components/ui/field'
import { buzz } from '@/lib/buzz'
import { cn } from '@/lib/cn'
import { errorMessage } from '@/lib/errors'
import { duoNames, plural, shortName } from '@/lib/format'
import { drawDuos, pickOne } from '@/lib/match/draw'
import { createClient } from '@/lib/supabase/client'
import type { LiveMatch, Member } from '@/lib/types'
import { DRAW_MS, Deck, MatchTable, SuitBadge, sideOf, type Draw, type Seats } from './match-table'
import { SIDE_SUIT } from './score-card'

/** Ordem de preenchimento: fecha uma dupla, depois a outra. */
const FILL_ORDER = [0, 2, 1, 3]

export function NewMatch({
  groupId,
  members,
  live,
  viewerId,
  initialSeats,
  initialDealer,
}: {
  groupId: string
  members: Member[]
  live: LiveMatch[]
  viewerId: string
  initialSeats: Seats
  initialDealer: string | null
}) {
  const router = useRouter()
  const people = useMembersOnline(groupId, members)
  const byId = useMemo(() => new Map(people.map((member) => [member.id, member])), [people])
  const busy = useMemo(() => new Map(live.flatMap((match) => match.players.map((player) => [player.id, match.id] as const))), [live])

  const [chosen, setChosen] = useState<Seats>(initialSeats)
  const [aim, setAim] = useState<number | null>(null)
  /** A pessoa, e não a cadeira: se ela trocar de lugar no sorteio, continua dando as cartas. */
  const [dealer, setDealer] = useState<string | null>(initialDealer)
  const [draw, setDraw] = useState<Draw | null>(null)
  /** O que deu o último sorteio. Vale até alguém mexer na mesa. */
  const [drawn, setDrawn] = useState<'novas' | 'mesmas' | null>(null)
  const [name, setName] = useState('')
  const [search, setSearch] = useState('')
  const [failure, setFailure] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)
  const token = useRef<string | null>(null)
  const opened = useRef(false)
  const table = useRef<HTMLDivElement>(null)

  // Alguém escolhido pode ter entrado em outra partida enquanto esta era montada.
  const seats = chosen.map((id) => (id && byId.has(id) && !busy.has(id) ? id : null))
  const taken = seats.filter(Boolean).length
  const full = taken === 4
  const next = aim !== null && !seats[aim] ? aim : (FILL_ORDER.find((seat) => !seats[seat]) ?? null)
  const dealerSeat = full && dealer ? seats.indexOf(dealer) : -1
  const nameAt = (seat: number) => shortName(byId.get(seats[seat]!)!.display_name)
  const duo = (side: 'A' | 'B') => duoNames(seats.filter((_, seat) => sideOf(seat) === side).map((id) => byId.get(id!)!), true)

  // A tela segue montada depois que a partida começa: na volta, vem limpa.
  const clean = useEffectEvent(() => {
    if (!opened.current) return
    opened.current = false
    token.current = null
    setChosen(initialSeats)
    setDealer(initialDealer)
    setAim(null)
    setDrawn(null)
    setName('')
    setSearch('')
    setOpening(false)
  })
  useLayoutEffect(() => () => clean(), [])

  // O sorteio anda sozinho: as cartas viram, as pessoas trocam de lugar e pronto.
  useEffect(() => {
    if (!draw) return
    const revealing = draw.stage === 'cartas'
    const ticks = revealing && setTimeout(() => buzz([12, DRAW_MS.turnEvery - 12, 12, DRAW_MS.turnEvery - 12, 12, DRAW_MS.turnEvery - 12, 40]), DRAW_MS.turn)
    const step = setTimeout(
      () => {
        if (revealing) setChosen(draw.to)
        setDraw(revealing ? { ...draw, stage: 'lugares' } : null)
      },
      revealing ? DRAW_MS.revealed : DRAW_MS.seated,
    )
    return () => {
      if (ticks) clearTimeout(ticks)
      clearTimeout(step)
    }
  }, [draw])

  function change(update: Seats) {
    setChosen(update)
    setFailure(null)
    setDrawn(null)
    // Com os quatro escolhidos, já fica sorteado quem dá as cartas. Dá para trocar.
    if (update.every(Boolean) && !update.includes(dealer)) setDealer(pickOne(update))
  }

  function toggle(member: Member) {
    if (draw) return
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
    if (draw) return
    setAim(seat)
    change(seats.map((id, index) => (index === seat ? null : id)))
  }

  function shuffle() {
    if (draw || !full) return
    const to = drawDuos(seats)
    setFailure(null)
    setDrawn(to[2] === seats[2] ? 'mesmas' : 'novas')
    table.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) setChosen(to)
    else setDraw({ to, stage: 'cartas' })
  }

  async function open(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!full || draw) return
    setOpening(true)
    setFailure(null)
    // O mesmo pedido, repetido por queda de conexão, não cria duas partidas.
    token.current ??= crypto.randomUUID()
    const { data, error } = await createClient().rpc('create_match', {
      p_group_id: groupId,
      p_seats: seats as string[],
      p_name: name.trim() || undefined,
      p_dealer: dealerSeat >= 0 ? dealerSeat : pickOne([0, 1, 2, 3]),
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
    <form onSubmit={open} noValidate className="grid grid-cols-1 gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <div className="min-w-0 lg:sticky lg:top-10 lg:self-start">
        <MatchTable
          ref={table}
          seats={seats}
          byId={byId}
          next={next}
          dealer={dealerSeat >= 0 ? dealerSeat : null}
          draw={draw}
          onSeat={(seat) => (seats[seat] ? clear(seat) : setAim(seat))}
        >
          {full && drawn && !draw ? (
            <span className="max-w-[42cqw] animate-chegar text-center" aria-hidden="true">
              <span className="block type-display text-[1.9rem]">{drawn === 'mesmas' ? 'Deu igual!' : 'Sorteado!'}</span>
              <span className="mt-1.5 block text-sm leading-tight">{drawn === 'mesmas' ? 'As duplas ficam como estavam' : 'Sentem nesta ordem'}</span>
            </span>
          ) : full ? (
            <Deck shuffling={draw?.stage === 'cartas'} />
          ) : (
            <span className="text-center">
              <span className="block type-display text-[2.6rem] tabular">{taken}/4</span>
              <span className="text-sm text-fog">escolhidos</span>
            </span>
          )}
        </MatchTable>
      </div>

      <div className="min-w-0">
        <fieldset className="min-w-0">
          <legend className="type-display text-[1.6rem]">Quem vai jogar</legend>
          <p className="mt-1.5 text-[0.95rem] text-fog">
            {full ? 'Quem fica de frente forma dupla. Para tirar alguém, toque na pessoa.' : 'Escolha os quatro, estejam online ou não. Depois dá para sortear as duplas.'}
          </p>
          {members.length > 12 && (
            <Field label="Procurar no grupo" type="search" autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} className="mt-4 -mb-2" />
          )}
          <ul className="mt-4 grid grid-cols-4 gap-x-1.5 gap-y-3 sm:grid-cols-5 xl:grid-cols-6">
            {listed.map((member) => (
              <Pick
                key={member.id}
                member={member}
                seat={seats.indexOf(member.id)}
                undecided={draw?.stage === 'cartas'}
                playing={busy.has(member.id)}
                you={member.id === viewerId}
                onPick={() => toggle(member)}
              />
            ))}
          </ul>
        </fieldset>

        {full && (
          <fieldset className="mt-8 animate-chegar">
            <legend className="type-display text-[1.6rem]">Quem dá as cartas?</legend>
            <p className="mt-1.5 text-[0.95rem] text-fog">
              Quem dá as cartas é o pé.{' '}
              {dealerSeat >= 0 && (
                <>
                  <strong className="type-label text-canary">{nameAt((dealerSeat + 1) % 4)}</strong>, à direita, é o mão e começa.
                </>
              )}
            </p>
            <div className="mt-4 grid grid-cols-5 gap-1.5">
              {seats.map((id, seat) => (
                <label
                  key={id}
                  className="relative flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 text-center transition-colors hover:bg-ivory/5 has-checked:bg-felt-700 has-focus-visible:outline-2 has-focus-visible:outline-canary"
                >
                  <input type="radio" name="pe" checked={dealerSeat === seat} onChange={() => setDealer(id)} className="absolute inset-0 cursor-pointer appearance-none opacity-0" />
                  <PlayerAvatar player={byId.get(id!)!} className={cn('size-12 transition-opacity', dealerSeat !== seat && 'opacity-60')} />
                  <span className="w-full truncate text-sm">{nameAt(seat)}</span>
                </label>
              ))}
              <button type="button" onClick={() => setDealer(pickOne(seats.filter((id) => id !== dealer)))} className="flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 transition-colors hover:bg-ivory/5">
                <span className="grid size-12 place-items-center rounded-full bg-felt-700 text-2xl">
                  <DiceFiveIcon weight="fill" aria-hidden="true" />
                </span>
                <span className="text-sm">
                  Sortear<span className="sr-only"> quem dá as cartas</span>
                </span>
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

      <div className="sticky bottom-0 z-10 -mx-4 bg-felt-900 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] before:absolute before:inset-x-0 before:bottom-full before:h-8 before:bg-linear-to-t before:from-felt-900 before:to-felt-900/0 sm:-mx-6 sm:px-6 lg:col-start-2 lg:mx-0 lg:px-0">
        {full && (
          <p className="mb-2.5 flex min-h-6 items-center justify-center gap-x-3 text-[0.95rem] lg:justify-start">
            {draw?.stage === 'cartas' ? (
              <span className="text-fog">Quem tirar o mesmo naipe joga junto</span>
            ) : (
              <>
                <DuoLine side="A">{duo('A')}</DuoLine>
                <span className="text-fog" aria-label="contra">
                  ×
                </span>
                <DuoLine side="B">{duo('B')}</DuoLine>
              </>
            )}
          </p>
        )}
        <p role="status" className="sr-only">
          {full && drawn && !draw && `${drawn === 'mesmas' ? 'Deu as mesmas duplas' : 'Duplas sorteadas'}: ${duo('A')} contra ${duo('B')}.`}
        </p>
        <div className="flex flex-wrap gap-2.5 *:flex-1 lg:*:max-w-60">
          {full && (
            <Button size="lg" className="px-2.5" icon={<ShuffleAngularIcon weight="bold" className="text-xl" aria-hidden="true" />} aria-disabled={draw !== null || opening} onClick={shuffle}>
              {drawn ? 'Sortear de novo' : 'Sortear duplas'}
            </Button>
          )}
          <Button type="submit" look="truco" size="lg" className="px-2.5" disabled={!full || draw !== null} loading={opening}>
            {full ? 'Começar partida' : `Falta${4 - taken === 1 ? '' : 'm'} ${plural(4 - taken, 'pessoa', 'pessoas')}`}
          </Button>
        </div>
      </div>
    </form>
  )
}

function DuoLine({ side, children }: { side: 'A' | 'B'; children: string }) {
  return (
    <span className="flex min-w-0 animate-chegar items-center gap-1.5">
      <SuitIcon suit={SIDE_SUIT[side]} className={cn('size-3.5 shrink-0', side === 'A' ? 'text-copas-light' : 'text-ivory')} />
      <span className="type-label leading-tight text-balance">{children}</span>
    </span>
  )
}

function Pick({ member, seat, undecided, playing, you, onPick }: { member: Member; seat: number; undecided: boolean; playing: boolean; you: boolean; onPick: () => void }) {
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
          <PlayerAvatar
            player={member}
            online={seated ? undefined : member.online}
            className={cn('size-15 rounded-full transition-shadow', playing && 'opacity-55 grayscale', seated && 'ring-3', seated && (undecided ? 'ring-felt-400' : side === 'A' ? 'ring-copas' : 'ring-ivory'))}
          />
          {seated && !undecided && <SuitBadge side={side} className="absolute -right-1 -bottom-1" />}
        </span>
        <span className={cn('w-full truncate text-sm leading-tight', playing && 'text-fog')}>{you ? 'Você' : shortName(member.display_name)}</span>
        {playing && <span className="-mt-1 text-xs text-copas-light">jogando</span>}
      </button>
    </li>
  )
}
