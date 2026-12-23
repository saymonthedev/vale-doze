'use client'

import { useState, type ReactNode } from 'react'
import { SuitIcon } from '@/components/brand/suit'
import type { Side } from '@/lib/types'
import { cn } from '@/lib/cn'

export const SIDE_SUIT = { A: 'copas', B: 'espadas' } as const

function Page({ side, value, raised, className, onAnimationEnd }: { side: Side; value: number; raised: boolean; className?: string; onAnimationEnd?: () => void }) {
  const suit = SIDE_SUIT[side]
  return (
    <span
      className={cn('absolute inset-0 grid place-items-center rounded-card bg-ivory shadow-card', raised && 'pb-[clamp(2.4rem,17cqh,4.6rem)]', side === 'A' ? 'text-copas' : 'text-ink', className)}
      onAnimationEnd={onAnimationEnd}
      aria-hidden="true"
    >
      <SuitIcon suit={suit} className="absolute top-[4.5cqmin] left-[5cqmin] size-[clamp(1rem,13cqmin,2.6rem)]" />
      <span
        className={cn(
          'numero-carta type-display leading-[0.72] tracking-[-0.03em] tabular',
          // Com dois algarismos, o número estreita em vez de encolher.
          value > 9 && '[--estreito:.84]',
          raised ? (value > 9 ? 'text-[min(112cqw,76cqh)]' : 'text-[min(128cqw,76cqh)]') : value > 9 ? 'text-[min(116cqw,94cqh)]' : 'text-[min(136cqw,94cqh)]',
        )}
      >
        {value}
      </span>
      <SuitIcon suit={suit} className="absolute right-[5cqmin] bottom-[4.5cqmin] size-[clamp(1rem,13cqmin,2.6rem)] rotate-180" />
    </span>
  )
}

/**
 * Placar de argolas: cada ponto vira uma folha. Quando dá para marcar, a carta inteira é o
 * botão, e o que ela faz está escrito embaixo do número.
 */
export function ScoreCard({
  side,
  score,
  onTap,
  disabled = false,
  action,
  label,
  gain,
  badge,
  dimmed = false,
  className,
}: {
  side: Side
  score: number
  onTap?: () => void
  disabled?: boolean
  /** O que o toque faz, escrito na carta: "+1". */
  action?: string
  /** Descrição para leitores de tela, com o placar e o que o toque faz. */
  label: string
  /** Pontos que acabaram de entrar. A chave reinicia a animação. */
  gain?: { value: number; key: number } | null
  badge?: ReactNode
  dimmed?: boolean
  className?: string
}) {
  const [shown, setShown] = useState(score)
  const [turn, setTurn] = useState<{ from: number; to: number; key: number } | null>(null)
  if (score !== shown) {
    setShown(score)
    setTurn({ from: shown, to: score, key: (turn?.key ?? 0) + 1 })
  }

  const up = turn ? turn.to > turn.from : false
  const content = (
    <>
      {/* Folhas de baixo: dão a espessura do bloco. */}
      <span className="absolute inset-x-[3%] top-[2%] -bottom-[7px] rounded-card bg-ivory-300 shadow-[0_18px_34px_-14px_rgb(0_0_0/.7)]" aria-hidden="true" />
      <span className="absolute inset-x-[1.5%] top-[1%] -bottom-[4px] rounded-card bg-ivory-200" aria-hidden="true" />
      <Page side={side} value={turn && !up ? turn.from : score} raised={Boolean(action)} />
      {turn && (
        <Page
          key={`folha-${turn.key}`}
          side={side}
          raised={Boolean(action)}
          value={up ? turn.from : turn.to}
          className={cn('folha', up ? 'folha-sai' : 'folha-entra')}
          onAnimationEnd={() => setTurn((current) => (current?.key === turn.key ? null : current))}
        />
      )}
      {/* Argolas */}
      <span className="pointer-events-none absolute inset-x-0 -top-[9px] flex justify-center gap-[34%]" aria-hidden="true">
        {[0, 1].map((ring) => (
          <span key={ring} className="h-[22px] w-[9px] rounded-full bg-linear-to-b from-[#e9efe9] via-[#93a79c] to-[#4d6257] shadow-[0_2px_3px_rgb(0_0_0/.45)]" />
        ))}
      </span>
      {action && (
        <span
          className={cn(
            'pointer-events-none absolute bottom-[3.5%] left-1/2 grid h-[clamp(2.3rem,15cqh,3.6rem)] min-w-[54%] -translate-x-1/2 place-items-center rounded-full px-4 type-display text-[clamp(1.35rem,9cqh,2.1rem)] text-ivory shadow-[inset_0_-3px_0_rgb(0_0_0/.22)]',
            side === 'A' ? 'bg-copas' : 'bg-ink',
          )}
          aria-hidden="true"
        >
          {action}
        </span>
      )}
      {gain && (
        <span
          key={`ganho-${gain.key}`}
          className={cn(
            'pointer-events-none absolute top-[9%] left-1/2 -translate-x-1/2 type-display text-[clamp(1.8rem,24cqmin,4rem)]',
            gain.value < 0 ? 'text-ink-soft' : 'text-felt-500',
          )}
          aria-hidden="true"
        >
          <span className="block animate-subir">{gain.value > 0 ? `+${gain.value}` : `−${Math.abs(gain.value)}`}</span>
        </span>
      )}
    </>
  )

  const shape = cn('relative block w-full rounded-card text-left transition-transform duration-150 ease-out [container-type:size]', className)
  // O selo fica fora do filtro: a carta apaga, o grito de truco não.
  const face = (
    <>
      <span className={cn('absolute inset-0 rounded-card transition-[filter] duration-150 [perspective:1100px]', dimmed && 'brightness-[.8] saturate-[.8]')}>{content}</span>
      {badge}
    </>
  )

  return onTap ? (
    <button
      type="button"
      onClick={onTap}
      disabled={disabled}
      aria-label={label}
      className={cn(shape, 'touch-manipulation select-none', !disabled && 'active:translate-y-[3px] active:scale-[.985]')}
    >
      {face}
    </button>
  ) : (
    <div role="img" aria-label={label} className={shape}>
      {face}
    </div>
  )
}

/** Os tentos: doze lugares, um para cada ponto da partida. */
export function Tentos({ side, score, className }: { side: Side; score: number; className?: string }) {
  return (
    <span className={cn('grid grid-cols-12 gap-[2.2%]', className)} aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => {
        const filled = index < score
        return (
          <span
            key={index}
            className={cn(
              'grid aspect-square place-items-center rounded-full',
              index === 11 ? 'shadow-[inset_0_0_0_1.5px_var(--color-canary)]' : 'shadow-[inset_0_0_0_1.5px_rgb(251_247_236/.22)]',
            )}
          >
            {filled && (
              <span
                className={cn(
                  'block size-full animate-ficha rounded-full shadow-[inset_0_0_0_1.5px_rgb(0_0_0/.22),inset_0_0_0_3px_currentColor]',
                  side === 'A' ? 'bg-copas text-[#f0776c]' : 'bg-ivory text-[#b9b09a]',
                )}
              />
            )}
          </span>
        )
      })}
    </span>
  )
}
