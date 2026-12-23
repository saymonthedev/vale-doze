'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useOptimistic, useTransition, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/field'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/cn'
import type { Player } from '@/lib/types'

/** Todas as partidas, só as suas ou as de alguém. A escolha fica no endereço. */
export function HistoryFilter({
  viewerId,
  players,
  player,
  more,
  children,
}: {
  viewerId: string
  players: Pick<Player, 'id' | 'display_name'>[]
  player: string | null
  /** Endereço com mais partidas, se houver. */
  more: { page: number; left: number } | null
  children: ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  const [current, setCurrent] = useOptimistic(player)
  const [loadingMore, startMore] = useTransition()

  const address = (id: string | null, page = 1) => {
    const params = new URLSearchParams()
    if (id) params.set('jogador', id)
    if (page > 1) params.set('pagina', String(page))
    const text = params.toString()
    return text ? `${pathname}?${text}` : pathname
  }

  function choose(id: string | null) {
    startTransition(() => {
      setCurrent(id)
      router.replace(address(id), { scroll: false })
    })
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5" role="group" aria-label="Filtrar partidas">
        <Segmented
          label="De quem"
          value={current === null ? 'todas' : current === viewerId ? 'minhas' : 'outra'}
          onChange={(value) => choose(value === 'minhas' ? viewerId : null)}
          options={[
            { value: 'todas', label: 'Todas' },
            { value: 'minhas', label: 'Só as minhas' },
          ]}
        />
        <Select label="Partidas de" hideLabel value={current && current !== viewerId ? current : ''} onChange={(event) => choose(event.target.value || null)} className="min-w-34 flex-1 sm:max-w-60">
          <option value="">De alguém</option>
          {players
            .filter(({ id }) => id !== viewerId)
            .map(({ id, display_name }) => (
              <option key={id} value={id}>
                {display_name}
              </option>
            ))}
        </Select>
      </div>
      <div className={cn('mt-7 transition-opacity duration-200', pending && 'opacity-45')} aria-busy={pending}>
        {children}
        {more && (
          <Button look="pano" size="lg" className="mt-6 w-full" loading={loadingMore} onClick={() => startMore(() => router.replace(address(player, more.page), { scroll: false }))}>
            Ver mais antigas ({more.left})
          </Button>
        )}
      </div>
    </>
  )
}
