import { TrophyIcon } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { AvatarStack } from '@/components/ui/avatar'
import { cn } from '@/lib/cn'
import { duoNames, formatWhen } from '@/lib/format'
import type { ResultItem } from '@/lib/types'

/**
 * Resultado em duas linhas, como em tabela de campeonato: quem ganhou em destaque. No
 * celular, a data vai em cima e os nomes ficam com a largura toda.
 */
export function ResultRow({ result, highlight, children }: { result: ResultItem; highlight?: string; children: ReactNode }) {
  const rows = [
    { side: 'A', players: result.a, score: result.score_a },
    { side: 'B', players: result.b, score: result.score_b },
  ] as const
  return (
    <li>
      <Link href={`/partida/${result.id}`} className="flex flex-col gap-2 rounded-2xl px-3 py-3.5 transition-colors hover:bg-ivory/5 sm:flex-row-reverse sm:items-stretch sm:gap-5 sm:py-3">
        <div className="flex flex-wrap gap-x-3 text-[0.9rem] leading-snug text-fog sm:w-42 sm:shrink-0 sm:flex-col sm:flex-nowrap sm:justify-center sm:border-l sm:border-ivory/12 sm:pl-5">{children}</div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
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
      </Link>
    </li>
  )
}

export function ResultList({ results, now, showGroup, highlight }: { results: ResultItem[]; now: number; showGroup?: boolean; highlight?: string }) {
  return (
    <ul className="-mx-3 divide-y divide-ivory/8">
      {results.map((result) => (
        <ResultRow key={result.id} result={result} highlight={highlight}>
          <span className="first-letter:uppercase">{formatWhen(result.finished_at, now)}</span>
          {showGroup && result.group && <span className="min-w-0 truncate text-fog-dim">{result.group.name}</span>}
        </ResultRow>
      ))}
    </ul>
  )
}
