import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/format'
import type { PlayerStats } from '@/lib/types'

/** Número grande com a unidade embaixo, como em placar. */
export function Figure({ value, label, tone, className }: { value: ReactNode; label: ReactNode; tone?: 'canario' | 'copas'; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col-reverse justify-end', className)}>
      <dt className="mt-1 text-[0.95rem] leading-snug text-fog">{label}</dt>
      <dd className={cn('type-display text-[2.6rem] tabular', tone === 'canario' && 'text-canary', tone === 'copas' && 'text-copas-light')}>{value}</dd>
    </div>
  )
}

/** "3 vitórias seguidas" ou "2 derrotas seguidas" */
export function streakText(streak: number) {
  const size = Math.abs(streak)
  if (size === 0) return 'sem sequência'
  if (streak > 0) return size === 1 ? 'vitória na última' : 'vitórias seguidas'
  return size === 1 ? 'derrota na última' : 'derrotas seguidas'
}

/** Quatro números em linhas, para caber ao lado da carta. */
export function MiniStats({ stats, className }: { stats: PlayerStats; className?: string }) {
  const rows = [
    { value: formatNumber(stats.wins), label: stats.wins === 1 ? 'vitória' : 'vitórias' },
    { value: formatNumber(stats.losses), label: stats.losses === 1 ? 'derrota' : 'derrotas' },
    { value: `${Math.round(stats.win_rate)}%`, label: 'de vitórias' },
    { value: Math.abs(stats.current_streak), label: streakText(stats.current_streak), hot: stats.current_streak > 1 },
  ]
  return (
    <dl className={cn('grid gap-3', className)}>
      {rows.map(({ value, label, hot }) => (
        <div key={label} className="flex flex-row-reverse items-baseline justify-end gap-3">
          <dt className="min-w-0 leading-tight text-fog">{label}</dt>
          <dd className={cn('w-[3.6rem] shrink-0 text-right type-display text-[2.1rem] tabular', hot && 'text-canary')}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
