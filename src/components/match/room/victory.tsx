'use client'

import Link from 'next/link'
import { useEffect, useRef, type CSSProperties } from 'react'
import { Chip, type ChipTone } from '@/components/brand/chip'
import { SuitIcon } from '@/components/brand/suit'
import { SIDE_SUIT } from '@/components/match/score-card'
import { PlayerAvatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import type { Suit } from '@/lib/avatar/options'
import { cn } from '@/lib/cn'
import { otherSide, scoreOf } from '@/lib/match/rules'
import type { Match } from '@/lib/types'
import { RematchButton } from './rematch'
import type { Table } from './seats'

const SUITS: Suit[] = ['copas', 'espadas', 'ouros', 'paus']
const TONES: ChipTone[] = ['copas', 'canario', 'marfim', 'azul', 'preto', 'feltro']

// Posições fixas, espalhadas a olho, para o servidor e o navegador desenharem igual.
const PIECES = Array.from({ length: 22 }, (_, index) => ({
  left: (index * 37 + 11) % 97,
  size: 26 + ((index * 17) % 34),
  duration: 4.2 + ((index * 13) % 30) / 10,
  delay: -((index * 29) % 60) / 10,
  from: (index * 71) % 360,
  chip: index % 3 !== 0,
}))

function remark(loser: number, table: Table, side: 'A' | 'B') {
  const names = table.duo(side)
  if (loser === 0) return `${names} não saíram do zero. Capote!`
  if (loser === 11) return `No detalhe: ${names} pararam no 11.`
  if (loser >= 9) return `${names} venderam caro.`
  return `${names} ficaram pelo caminho.`
}

export function Victory({ match, table, viewerId, onClose, groupHref, newMatchHref }: { match: Match; table: Table; viewerId: string; onClose: () => void; groupHref: string; newMatchHref: string }) {
  const winner = match.winner!
  const winners = table.side(winner)
  const loser = otherSide(winner)
  const loserScore = scoreOf(match, loser)
  const mine = winners.some((player) => player.id === viewerId)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="vitoria" className="fixed inset-0 z-40 flex flex-col items-center overflow-y-auto overflow-x-hidden bg-[radial-gradient(120%_70%_at_50%_0%,#20654f_0%,#0a231b_70%)] px-5">
      {/* Da altura dos nomes para baixo a chuva fica fraquinha, para não brigar com o texto. */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden [mask-image:linear-gradient(#000_32%,rgb(0_0_0/.16)_46%)] motion-reduce:hidden" aria-hidden="true">
        {PIECES.map((piece, index) => (
          <span
            key={index}
            className="absolute top-0 animate-cair"
            style={
              {
                left: `${piece.left}%`,
                width: piece.size,
                height: piece.size,
                animationDuration: `${piece.duration}s`,
                animationDelay: `${piece.delay}s`,
                // Cai por uns segundos e para: depois, fica só o resultado para ler.
                animationIterationCount: 2,
                '--giro-de': `${piece.from}deg`,
                '--giro-ate': `${piece.from + (index % 2 ? 420 : -380)}deg`,
              } as CSSProperties
            }
          >
            {piece.chip ? (
              <Chip tone={TONES[index % TONES.length]} className="size-full" />
            ) : (
              <span className={cn('grid size-full place-items-center rounded-[22%] bg-ivory', index % 2 ? 'text-ink' : 'text-copas')}>
                <SuitIcon suit={SUITS[index % 4]} className="size-3/5" />
              </span>
            )}
          </span>
        ))}
      </div>

      <div className="relative my-auto flex w-full max-w-md flex-col items-center py-[max(1.5rem,env(safe-area-inset-top))] text-center">
        <h1 id="vitoria" ref={heading} tabIndex={-1} className="animate-carimbo type-display text-[min(34vw,10.5rem)] leading-[.8] text-canary uppercase outline-none [text-shadow:0_6px_0_#8a6812,0_24px_40px_rgb(0_0_0/.5)] deitado:text-[6rem]">
          Doze!
        </h1>
        <div className="mt-7 flex items-end justify-center">
          {winners.map((player, index) => (
            <span key={player.id} className={cn('relative animate-chegar', index > 0 && '-ml-5')} style={{ animationDelay: `${180 + index * 110}ms` }}>
              <PlayerAvatar player={player} className="size-32 rounded-full shadow-[0_0_0_5px_var(--color-canary),0_20px_34px_-10px_rgb(0_0_0/.7)] deitado:size-22" />
            </span>
          ))}
        </div>
        <p className="mt-5 type-display text-[2.3rem]">{table.duo(winner)}</p>
        <p className="mt-2 text-[1.05rem] text-fog">{mine ? 'Vocês levaram. Pode cantar.' : 'levaram a partida.'}</p>

        <p className="mt-6 flex items-center gap-4" aria-label={`Placar final: 12 a ${loserScore}`}>
          <FinalNumber value={12} suit={SIDE_SUIT[winner]} />
          <span className="type-display text-[2rem] text-fog">×</span>
          <FinalNumber value={loserScore} suit={SIDE_SUIT[loser]} dim />
        </p>
        <p className="mt-4 text-fog">{remark(loserScore, table, loser)}</p>

        <div className="mt-8 grid w-full gap-2.5">
          <RematchButton match={match} seats={table.seats.map((player) => player.id)} />
          <div className="grid grid-cols-2 gap-2.5">
            <Link href={newMatchHref} className="grid h-12 place-items-center rounded-xl bg-felt-700 type-label shadow-[inset_0_0_0_1px_rgb(251_247_236/.14)] transition-colors hover:bg-felt-600">
              Trocar duplas
            </Link>
            <Button look="pano" className="h-12" onClick={onClose}>
              Ver resumo
            </Button>
          </div>
          <Link href={groupHref} className="mx-auto mt-1 grid h-11 place-items-center rounded-lg px-4 type-label text-fog underline decoration-ivory/25 underline-offset-4 hover:text-ivory">
            Voltar para o grupo
          </Link>
        </div>
      </div>
    </div>
  )
}

function FinalNumber({ value, suit, dim }: { value: number; suit: Suit; dim?: boolean }) {
  return (
    <span className={cn('relative grid h-20 w-[4.2rem] place-items-center rounded-card bg-ivory shadow-card', suit === 'copas' ? 'text-copas' : 'text-ink', dim && 'brightness-[.8]')}>
      <SuitIcon suit={suit} className="absolute top-1.5 left-1.5 size-3" />
      <span className="type-display text-[3.4rem] tabular">{value}</span>
    </span>
  )
}
