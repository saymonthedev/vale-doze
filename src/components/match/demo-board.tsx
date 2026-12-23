'use client'

import { useRef, useState } from 'react'
import { Chip, STAKE_TONES } from '@/components/brand/chip'
import type { Side } from '@/lib/types'
import { cn } from '@/lib/cn'
import { ScoreCard, Tentos } from './score-card'

const NEXT: Record<number, number> = { 1: 3, 3: 6, 6: 9, 9: 12 }
const CALL: Record<number, string> = { 1: 'Truco!', 3: 'Seis!', 6: 'Nove!', 9: 'Doze!' }

/** O marcador de verdade, para experimentar antes de criar conta. Nada daqui é salvo. */
export function DemoBoard() {
  const [score, setScore] = useState({ A: 0, B: 0 })
  const [stake, setStake] = useState(1)
  const [gain, setGain] = useState<{ side: Side; value: number; key: number } | null>(null)
  const taps = useRef(0)
  const winner = score.A === 12 ? 'A' : score.B === 12 ? 'B' : null

  function mark(side: Side) {
    if (winner) return
    const value = Math.min(stake, 12 - score[side])
    setScore((current) => ({ ...current, [side]: current[side] + value }))
    setGain({ side, value, key: ++taps.current })
    setStake(1)
  }

  function restart() {
    setScore({ A: 0, B: 0 })
    setGain(null)
    setStake(1)
  }

  const names = { A: 'Nós', B: 'Eles' }
  return (
    <section aria-label="Experimente o marcador" className="pano-linha w-full max-w-[29rem] rounded-[26px] bg-felt-850/80 px-6 pt-7 pb-6 sm:px-8">
      <div className="relative z-1 grid grid-cols-2 gap-5">
        {(['A', 'B'] as const).map((side) => (
          <div key={side} className="flex flex-col gap-4">
            <h2 className="type-display text-center text-2xl">{names[side]}</h2>
            <ScoreCard
              side={side}
              score={score[side]}
              onTap={winner ? undefined : () => mark(side)}
              action={winner ? undefined : `+${stake}`}
              label={`${names[side]}: ${score[side]} pontos. Tocar marca mais ${stake}.`}
              gain={gain?.side === side ? gain : null}
              dimmed={winner !== null && winner !== side}
              className="h-[13.5rem] sm:h-[16.5rem]"
            />
            <Tentos side={side} score={score[side]} />
          </div>
        ))}
      </div>
      <div className="relative z-1 mt-5 flex h-14 items-center justify-between gap-4">
        {winner ? (
          <>
            <p className="type-display text-2xl text-canary" role="status">
              {winner === 'A' ? 'Doze! Deu nós.' : 'Doze! Deu eles.'}
            </p>
            <button type="button" onClick={restart} className="h-11 rounded-xl bg-felt-700 px-4 type-label text-[0.95rem] hover:bg-felt-600">
              Outra partida
            </button>
          </>
        ) : (
          <>
            <p className="flex items-center gap-3 text-[0.95rem] text-fog">
              <Chip key={stake} tone={STAKE_TONES[stake]} className="size-12 animate-ficha">
                {stake}
              </Chip>
              <span>
                Esta mão
                <br />
                vale {stake}
              </span>
            </p>
            <button
              type="button"
              disabled={stake === 12}
              onClick={() => setStake(NEXT[stake])}
              className={cn(
                'h-12 min-w-32 rounded-xl bg-copas px-5 type-display text-2xl text-ivory uppercase shadow-[0_3px_0_var(--color-copas-dark)] transition-transform active:translate-y-[3px] active:shadow-none disabled:opacity-40',
              )}
            >
              {CALL[stake] ?? 'Vale 12'}
            </button>
          </>
        )}
      </div>
    </section>
  )
}
