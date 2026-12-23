import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { EraseMode } from '@/components/match/erase-mode'
import { HistoryFilter } from '@/components/match/history-filter'
import { ResultRow } from '@/components/match/result-row'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, LoadingNote, Skeleton } from '@/components/ui/feedback'
import { requestTime } from '@/lib/data/clock'
import { getGroup, getResults } from '@/lib/data/groups'
import { getViewer } from '@/lib/data/viewer'
import { dayOf, formatDayTitle, formatDuration, formatTime, plural, shortName } from '@/lib/format'
import { readFilters } from '@/lib/stats/filters'
import { isLeader, type ResultItem } from '@/lib/types'

export const metadata: Metadata = { title: 'Histórico' }

const PAGE = 20

export default function HistoryPage({ params, searchParams }: PageProps<'/grupos/[slug]/partidas'>) {
  return (
    <Suspense fallback={<HistorySkeleton />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function Content({ params, searchParams }: PageProps<'/grupos/[slug]/partidas'>) {
  const [{ slug }, search, now, viewer] = await Promise.all([params, searchParams, requestTime(), getViewer()])
  const group = await getGroup(slug)
  if (!group) notFound()

  const { player } = readFilters(search)
  const page = Math.min(50, Math.max(1, Math.trunc(Number(search.pagina)) || 1))
  const { items, total } = await getResults({ groupId: group.id, player: player ?? undefined, limit: page * PAGE })

  if (total === 0 && !player) {
    return (
      <EmptyState title="Nenhuma partida encerrada" action={<ButtonLink href={`/grupos/${slug}/partidas/nova`} look="truco" size="lg">Nova partida</ButtonLink>}>
        Cada partida que chegar ao doze fica guardada aqui, com o placar mão a mão.
      </EmptyState>
    )
  }

  const left = total - items.length
  const list = (
    <div className="flex flex-col gap-8">
      {byDay(items).map(({ day, results }) => (
        <section key={day} aria-labelledby={`dia-${day}`}>
          <h2 id={`dia-${day}`} className="flex items-baseline justify-between gap-4 border-b border-ivory/12 pb-2.5">
            <span className="type-display text-[1.4rem]">{formatDayTitle(day, now)}</span>
            <span className="shrink-0 text-[0.95rem] text-fog">{plural(results.length, 'partida', 'partidas')}</span>
          </h2>
          <ul className="-mx-3 divide-y divide-ivory/8">
            {results.map((result) => (
              <ResultRow key={result.id} result={result} highlight={player ?? undefined}>
                <span className="flex max-w-full min-w-0 gap-3">
                  <span className="type-label text-ivory">{formatTime(result.finished_at)}</span>
                  <span className="min-w-0 truncate">{result.name ?? `Partida ${result.number}`}</span>
                </span>
                {result.started_at && <span>Durou {formatDuration((Date.parse(result.finished_at) - Date.parse(result.started_at)) / 1000)}</span>}
                {result.scorer && <span className="min-w-0 truncate">Marcou: {shortName(result.scorer)}</span>}
              </ResultRow>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )

  return (
    <HistoryFilter viewerId={viewer.id} players={group.members} player={player} more={left > 0 ? { page: page + 1, left } : null}>
      {items.length === 0 ? (
        <EmptyState title="Nenhuma partida encerrada">{player === viewer.id ? 'Você ainda não terminou nenhuma partida neste grupo.' : 'Essa pessoa ainda não terminou nenhuma partida neste grupo.'}</EmptyState>
      ) : isLeader(group.my_role) ? (
        <EraseMode groupId={group.id} ids={items.map(({ id }) => id)} total={total}>
          {list}
        </EraseMode>
      ) : (
        <>
          <p className="sr-only" role="status">
            {plural(total, 'partida', 'partidas')}
          </p>
          {list}
        </>
      )}
    </HistoryFilter>
  )
}

function byDay(items: ResultItem[]) {
  const days: { day: string; results: ResultItem[] }[] = []
  for (const result of items) {
    const day = dayOf(result.finished_at)
    if (days.at(-1)?.day !== day) days.push({ day, results: [] })
    days.at(-1)!.results.push(result)
  }
  return days
}

function HistorySkeleton() {
  return (
    <>
      <LoadingNote>Buscando as partidas</LoadingNote>
      <Skeleton className="h-12 w-60 rounded-[14px]" />
      <div className="mt-7 grid gap-3">
        <Skeleton className="h-8 w-32" />
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-2xl" />
        ))}
      </div>
    </>
  )
}
