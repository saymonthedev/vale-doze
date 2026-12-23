'use client'

import { XIcon } from '@phosphor-icons/react/dist/ssr'
import { usePathname, useRouter } from 'next/navigation'
import { useOptimistic, useTransition, type ReactNode } from 'react'
import { Select } from '@/components/ui/field'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/cn'
import { duoNames, plural } from '@/lib/format'
import { LAST_OPTIONS, NO_FILTERS, PERIODS, isFiltered, writeFilters, type StatsFilters } from '@/lib/stats/filters'
import type { Player } from '@/lib/types'

/** Os filtros do ranking, todos à vista. Enquanto os números novos chegam, os antigos esmaecem. */
export function StatsFilterBar({
  filters,
  players,
  duos,
  found,
  children,
}: {
  filters: StatsFilters
  players: Pick<Player, 'id' | 'display_name'>[]
  duos: { key: string; players: Player[] }[]
  /** Quantas partidas passaram pelos filtros. */
  found: number
  children: ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  const [current, setCurrent] = useOptimistic(filters)
  const pairs = duos.filter(({ players }) => !current.player || players.some(({ id }) => id === current.player))

  function change(next: Partial<StatsFilters>) {
    const merged = { ...current, ...next }
    // Trocou o jogador: uma dupla sem ele não teria partida nenhuma.
    if (next.player && merged.duo && !merged.duo.includes(next.player)) merged.duo = null
    startTransition(() => {
      setCurrent(merged)
      router.replace(`${pathname}${writeFilters(merged)}`, { scroll: false })
    })
  }

  return (
    <>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end" role="group" aria-label="Filtros">
        <Segmented label="Período" value={current.period} onChange={(period) => change({ period })} options={PERIODS} className="*:px-1.5 lg:shrink-0 lg:*:px-3.5" />
        <div className="grid grid-cols-3 gap-2 lg:flex-1 lg:gap-3">
          <Select label="Jogador" value={current.player ?? ''} onChange={(event) => change({ player: event.target.value || null })}>
            <option value="">Todos</option>
            {players.map(({ id, display_name }) => (
              <option key={id} value={id}>
                {display_name}
              </option>
            ))}
          </Select>
          <Select label="Dupla" value={current.duo ?? ''} onChange={(event) => change({ duo: event.target.value || null })}>
            <option value="">Todas</option>
            {pairs.map(({ key, players }) => (
              <option key={key} value={key}>
                {duoNames(players)}
              </option>
            ))}
          </Select>
          <Select label="Partidas" value={current.last ?? ''} onChange={(event) => change({ last: Number(event.target.value) || null })}>
            <option value="">Todas</option>
            {LAST_OPTIONS.map((last) => (
              <option key={last} value={last}>
                Últimas {last}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {isFiltered(current) && (
        <p className="mt-3 flex items-center gap-3 text-[0.95rem] text-fog" role="status">
          {pending ? 'Refazendo as contas' : `${plural(found, 'partida', 'partidas')} com esses filtros.`}
          <button type="button" onClick={() => change(NO_FILTERS)} className="-my-2 inline-flex h-11 items-center gap-1.5 rounded-lg px-2 type-label text-ivory hover:text-canary">
            <XIcon weight="bold" aria-hidden="true" />
            Limpar filtros
          </button>
        </p>
      )}
      <div className={cn('mt-8 transition-opacity duration-200', pending && 'opacity-45')} aria-busy={pending}>
        {children}
      </div>
    </>
  )
}
