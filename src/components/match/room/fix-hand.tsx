'use client'

import { TrashIcon } from '@phosphor-icons/react/dist/ssr'
import { useState } from 'react'
import { Chip, STAKE_TONES } from '@/components/brand/chip'
import { SuitIcon } from '@/components/brand/suit'
import { SIDE_SUIT } from '@/components/match/score-card'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { cn } from '@/lib/cn'
import { STAKES, predict, type Action } from '@/lib/match/rules'
import type { TimelineEntry } from '@/lib/match/timeline'
import type { Match, Side } from '@/lib/types'
import { handLabel } from './history'
import type { Table } from './seats'

/**
 * Corrige qualquer mão já marcada: quem ganhou, quanto valeu, se empatou ou se nem existiu.
 * O placar e a ordem de mão e pé se acertam sozinhos.
 */
export function FixHandSheet({ entry, onClose, match, table, onPlay }: { entry: TimelineEntry | null; onClose: () => void; match: Match; table: Table; onPlay: (action: Action) => void }) {
  // Segura o conteúdo enquanto a folha desce.
  const [shown, setShown] = useState(entry)
  if (entry && entry !== shown) setShown(entry)
  return (
    <Sheet open={entry !== null} onOpenChange={(open) => !open && onClose()} title={shown ? `Corrigir ${handLabel(shown)?.toLowerCase()}` : ''}>
      {shown?.position && <FixForm key={shown.key} entry={shown} position={shown.position} match={match} table={table} onPlay={onPlay} onDone={onClose} />}
    </Sheet>
  )
}

function FixForm({ entry, position, match, table, onPlay, onDone }: { entry: TimelineEntry; position: number; match: Match; table: Table; onPlay: (action: Action) => void; onDone: () => void }) {
  const [side, setSide] = useState<Side | null>(entry.side)
  const [value, setValue] = useState(entry.points ?? 1)
  const action: Action = { type: 'fix_hand', hand: position, side, value }
  const after = predict(match, action)

  function play(chosen: Action) {
    onPlay(chosen)
    onDone()
  }

  return (
    <div className="flex flex-col gap-6 pb-1">
      <fieldset className="min-w-0">
        <legend className="mb-2.5 type-label text-[1.05rem]">Quem ganhou?</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {(['A', 'B'] as const).map((option) => (
            <Option key={option} checked={side === option} onPick={() => setSide(option)} className="h-24 flex-col gap-2">
              <span className={cn('grid size-9 place-items-center rounded-full', option === 'A' ? 'bg-copas text-ivory' : 'bg-ivory text-ink')}>
                <SuitIcon suit={SIDE_SUIT[option]} className="size-4.5" />
              </span>
              <span className="line-clamp-2 text-center text-[0.98rem] leading-tight">{table.duo(option)}</span>
            </Option>
          ))}
          <Option checked={side === null} onPick={() => setSide(null)} className="col-span-2 h-12">
            Ninguém, a mão empatou
          </Option>
        </div>
      </fieldset>

      {side && (
        <fieldset className="min-w-0">
          <legend className="mb-2.5 type-label text-[1.05rem]">Quanto valeu?</legend>
          <div className="flex justify-between gap-2 sm:justify-start sm:gap-4">
            {STAKES.map((stake) => (
              <button
                key={stake}
                type="button"
                aria-pressed={value === stake}
                aria-label={`${stake} ${stake === 1 ? 'ponto' : 'pontos'}`}
                onClick={() => setValue(stake)}
                className={cn('grid size-14 place-items-center rounded-full transition-transform active:scale-90', value === stake ? 'ring-3 ring-canary' : 'opacity-80 hover:opacity-100')}
              >
                <Chip tone={STAKE_TONES[stake]} className="size-12">
                  {stake}
                </Chip>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="flex flex-col gap-2">
        <p className="min-h-6 text-center text-fog" role="status">
          {after ? (
            <>
              O placar fica <strong className="type-label text-ivory">{after.score_a} a {after.score_b}</strong>.
            </>
          ) : (
            'Está marcado assim. Mude o que estiver errado.'
          )}
        </p>
        <Button size="lg" disabled={!after} onClick={() => play(action)}>
          Salvar correção
        </Button>
        <Button look="liso" icon={<TrashIcon weight="bold" className="text-xl" />} onClick={() => play({ type: 'drop_hand', hand: position })}>
          Essa mão não aconteceu
        </Button>
      </div>
    </div>
  )
}

function Option({ checked, onPick, className, children }: { checked: boolean; onPick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      onClick={onPick}
      className={cn(
        'flex min-w-0 items-center justify-center rounded-2xl px-3 type-label transition-colors',
        checked ? 'bg-felt-600 shadow-[inset_0_0_0_2.5px_var(--color-canary)]' : 'bg-felt-700 text-fog hover:bg-felt-600 hover:text-ivory',
        className,
      )}
    >
      {children}
    </button>
  )
}
