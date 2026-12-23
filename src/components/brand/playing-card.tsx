import type { CSSProperties, ReactNode } from 'react'
import type { Suit } from '@/lib/avatar/options'
import { cn } from '@/lib/cn'
import { SuitIcon } from './suit'

export function isRed(suit: Suit) {
  return suit === 'copas' || suit === 'ouros'
}

/** Índice de canto: o valor em cima, o naipe embaixo. */
export function CardIndex({ suit, rank, className }: { suit: Suit; rank?: ReactNode; className?: string }) {
  return (
    <span className={cn('flex flex-col items-center gap-1 leading-none', isRed(suit) ? 'text-copas' : 'text-ink', className)} aria-hidden="true">
      {rank !== undefined && <span className="type-display text-[1.55em]">{rank}</span>}
      <SuitIcon suit={suit} className="size-[1em]" />
    </span>
  )
}

/** Carta de baralho em marfim. É onde mora o que importa na tela. */
export function PlayingCard({
  suit,
  rank,
  children,
  className,
  indexClassName,
}: {
  suit?: Suit
  rank?: ReactNode
  children?: ReactNode
  className?: string
  indexClassName?: string
}) {
  return (
    <div className={cn('relative rounded-card bg-ivory text-ink shadow-card', className)}>
      {suit && <CardIndex suit={suit} rank={rank} className={cn('absolute top-3 left-3 text-base', indexClassName)} />}
      {children}
      {suit && <CardIndex suit={suit} rank={rank} className={cn('absolute right-3 bottom-3 rotate-180 text-base', indexClassName)} />}
    </div>
  )
}

const DIAMONDS = {
  backgroundImage:
    'repeating-linear-gradient(45deg, rgb(251 247 236 / .55) 0 1px, transparent 1px 6px), repeating-linear-gradient(-45deg, rgb(251 247 236 / .55) 0 1px, transparent 1px 6px)',
}

/** Carta virada para baixo. */
export function CardBack({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <span className={cn('block rounded-[0.5rem] bg-ivory p-[3px] shadow-[0_1px_4px_rgb(0_0_0/.5)]', className)} style={style} aria-hidden="true">
      <span className="block size-full rounded-[0.32rem] bg-[#b52a1f]" style={DIAMONDS} />
    </span>
  )
}
