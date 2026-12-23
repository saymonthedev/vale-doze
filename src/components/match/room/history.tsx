import { FlagCheckeredIcon, HandshakeIcon, InfoIcon, PencilSimpleIcon, PlayIcon } from '@phosphor-icons/react/dist/ssr'
import { SuitIcon } from '@/components/brand/suit'
import { SIDE_SUIT } from '@/components/match/score-card'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/format'
import type { TimelineEntry } from '@/lib/match/timeline'

/**
 * A história da partida, uma mão por linha. O que foi desfeito fica, riscado. Para quem
 * marca, cada mão tem um lápis: dá para corrigir qualquer uma, a qualquer momento.
 */
export function History({ entries, onFix, className }: { entries: TimelineEntry[]; onFix?: (entry: TimelineEntry) => void; className?: string }) {
  return (
    <ol className={cn('flex flex-col', className)}>
      {entries.map((entry) => (
        <Entry key={entry.key} entry={entry} onFix={onFix} />
      ))}
    </ol>
  )
}

export function handLabel({ hand, hands }: Pick<TimelineEntry, 'hand' | 'hands'>) {
  if (hand === null) return null
  return hands === 1 ? `Mão ${hand}` : hands === 2 ? `Mãos ${hand} e ${hand + 1}` : `Mãos ${hand} a ${hand + hands - 1}`
}

function Entry({ entry, onFix }: { entry: TimelineEntry; onFix?: (entry: TimelineEntry) => void }) {
  const { kind, side, points, title, notes, score, at, undone, undoneBy, tricks, position } = entry
  const isHand = kind === 'mao' || kind === 'empate'
  const detail = [...notes, undone && `Desfeito por ${undoneBy}`].filter(Boolean).join('. ')
  return (
    <li className={cn('flex items-start gap-3 border-t border-ivory/8 py-3 first:border-t-0', undone && 'opacity-60')}>
      <span
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-full text-base',
          kind === 'mao' ? (side === 'A' ? 'bg-copas text-ivory' : 'bg-ivory text-ink') : kind === 'andamento' ? 'bg-canary text-ink' : 'bg-felt-700 text-fog',
        )}
        aria-hidden="true"
      >
        {kind === 'mao' && side ? <SuitIcon suit={SIDE_SUIT[side]} className="size-4" /> : <KindIcon kind={kind} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('leading-snug', isHand || kind === 'andamento' ? 'type-label' : 'text-[0.98rem] text-fog', undone && 'line-through')}>
          {kind === 'mao' && points !== null && <span className={cn('mr-1.5 type-display text-[1.25rem]', !undone && 'text-canary')}>+{points}</span>}
          {title}
        </p>
        <p className="mt-0.5 text-[0.9rem] leading-snug text-fog">
          {[isHand && handLabel(entry), kind !== 'andamento' && formatTime(at)].filter(Boolean).join(', ')}
          {detail && <span className="block">{detail}.</span>}
        </p>
        {tricks.length > 0 && !undone && (
          <p className="mt-1.5 flex items-center gap-1" aria-label={`Rodadas: ${tricks.map((trick) => (trick === 'E' ? 'empate' : trick === 'A' ? 'copas' : 'espadas')).join(', ')}`}>
            {tricks.map((trick, index) => (
              <span
                key={index}
                className={cn('grid size-5 place-items-center rounded-[5px] text-[0.75rem]', trick === 'A' ? 'bg-copas text-ivory' : trick === 'B' ? 'bg-ivory text-ink' : 'bg-felt-600 text-fog')}
                aria-hidden="true"
              >
                {trick === 'E' ? '=' : <SuitIcon suit={SIDE_SUIT[trick]} className="size-3" />}
              </span>
            ))}
          </p>
        )}
      </div>
      {(isHand || kind === 'ajuste') && !undone && (
        <p className="mt-0.5 shrink-0 type-display text-[1.4rem] tabular" aria-label={`Placar: ${score[0]} a ${score[1]}`}>
          {score[0]}
          <span className="mx-1 text-[1rem] text-fog-dim">×</span>
          {score[1]}
        </p>
      )}
      {onFix && isHand && position !== null && !undone && (
        <button
          type="button"
          onClick={() => onFix(entry)}
          aria-label={`Corrigir ${handLabel(entry)?.toLowerCase()}`}
          className="-my-1.5 -mr-1.5 grid size-11 shrink-0 place-items-center rounded-full bg-felt-700 text-lg text-ivory transition-colors hover:bg-felt-600"
        >
          <PencilSimpleIcon weight="bold" />
        </button>
      )}
    </li>
  )
}

function KindIcon({ kind }: { kind: TimelineEntry['kind'] }) {
  switch (kind) {
    case 'inicio':
    case 'andamento':
      return <PlayIcon weight="fill" />
    case 'empate':
      return <HandshakeIcon weight="bold" />
    case 'ajuste':
      return <PencilSimpleIcon weight="bold" />
    case 'fim':
      return <FlagCheckeredIcon weight="bold" />
    default:
      return <InfoIcon weight="bold" />
  }
}
