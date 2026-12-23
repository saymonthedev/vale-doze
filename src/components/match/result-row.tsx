import { TrophyIcon } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { AvatarStack } from '@/components/ui/avatar'
import { cn } from '@/lib/cn'
import { duoNames, formatWhen } from '@/lib/format'
import type { ResultItem } from '@/lib/types'

/** Resultado em duas linhas, como em tabela de campeonato: quem ganhou em destaque. */
export function ResultRow({ result, now, showGroup = false, highlight }: { result: ResultItem; now: number; showGroup?: boolean; highlight?: string }) {
  const rows = [
    { side: 'A', players: result.a, score: result.score_a },
    { side: 'B', players: result.b, score: result.score_b },
  ] as const
  return (
    <li>
      <Link href={`/partida/${result.id}`} className="flex items-stretch gap-4 rounded-2xl px-3 py-3 transition-colors hover:bg-ivory/5">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {rows.map(({ side, players, score }) => {
            const won = result.winner === side
            return (
              <div key={side} className={cn('flex items-center gap-3', won ? 'text-ivory' : 'text-fog-dim')}>
                <AvatarStack players={players} size="size-7" className={cn(!won && 'opacity-60')} />
                <span className={cn('min-w-0 flex-1 truncate', won && 'type-label')}>
                  {duoNames(players, true)}
                  {highlight && players.some((player) => player.id === highlight) && <span className="sr-only"> (a dupla do jogador)</span>}
                </span>
                {won && <TrophyIcon weight="fill" className="shrink-0 text-canary" aria-label="Venceram" />}
                <span className="w-7 shrink-0 text-right type-display text-[1.5rem] tabular">{score}</span>
              </div>
            )
          })}
        </div>
        <div className="flex w-22 shrink-0 flex-col justify-center border-l border-ivory/12 pl-4 text-sm leading-snug text-fog">
          <span>{formatWhen(result.finished_at, now)}</span>
          {showGroup && result.group && <span className="truncate text-fog-dim">{result.group.name}</span>}
        </div>
      </Link>
    </li>
  )
}

export function ResultList({ results, now, showGroup, highlight }: { results: ResultItem[]; now: number; showGroup?: boolean; highlight?: string }) {
  return (
    <ul className="-mx-3 divide-y divide-ivory/8">
      {results.map((result) => (
        <ResultRow key={result.id} result={result} now={now} showGroup={showGroup} highlight={highlight} />
      ))}
    </ul>
  )
}
