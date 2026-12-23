import { PlusIcon } from '@phosphor-icons/react/dist/ssr'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { MoreLink, Section } from '@/components/app/page'
import { MembersStrip } from '@/components/group/members-strip'
import { LiveCard } from '@/components/match/live-card'
import { ResultList } from '@/components/match/result-row'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, LoadingNote, Skeleton } from '@/components/ui/feedback'
import { cn } from '@/lib/cn'
import { requestTime } from '@/lib/data/clock'
import { getGroup, getLiveMatches, getResults } from '@/lib/data/groups'
import { getViewer } from '@/lib/data/viewer'
import { canOpenMatch } from '@/lib/types'

export const metadata: Metadata = { title: 'Ao vivo' }

export default function GroupTablePage({ params }: PageProps<'/grupos/[slug]'>) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}

async function Content({ params }: Pick<PageProps<'/grupos/[slug]'>, 'params'>) {
  const { slug } = await params
  const group = await getGroup(slug)
  if (!group) notFound()
  const [now, viewer, everyLive, results] = await Promise.all([requestTime(), getViewer(), getLiveMatches(), getResults({ groupId: group.id, limit: 6 })])
  const live = everyLive.filter((match) => match.group_id === group.id)
  const base = `/grupos/${slug}`
  const enough = group.members.length >= 4
  const canOpen = canOpenMatch(group)

  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-9 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0">
        {live.length > 0 ? (
          <Section
            title={live.length === 1 ? 'Partida ao vivo' : `${live.length} partidas ao vivo`}
            action={canOpen && enough ? <MoreLink href={`${base}/partidas/nova`}>Nova partida</MoreLink> : undefined}
          >
            <div className={cn('grid gap-3', live.length > 1 && 'md:grid-cols-2')}>
              {live.map((match) => (
                <LiveCard key={match.id} match={match} viewerId={viewer.id} />
              ))}
            </div>
          </Section>
        ) : enough ? (
          <EmptyState
            title="Ninguém jogando agora"
            action={
              canOpen && (
                <ButtonLink href={`${base}/partidas/nova`} look="truco" size="lg" icon={<PlusIcon weight="bold" className="text-xl" />}>
                  Nova partida
                </ButtonLink>
              )
            }
          >
            {canOpen ? 'Escolha os quatro e comece. Quem cria a partida marca os pontos.' : 'Neste grupo, só o líder e os admins criam partidas. Chame um deles.'}
          </EmptyState>
        ) : (
          <EmptyState
            title={group.members.length === 3 ? 'Falta um para o truco' : `Faltam ${4 - group.members.length} para o truco`}
            action={
              <ButtonLink href={`${base}/membros`} size="lg">
                Convidar a turma
              </ButtonLink>
            }
          >
            Mande o link do grupo. Com quatro pessoas, já dá para jogar.
          </EmptyState>
        )}

        {results.items.length > 0 && (
          <Section title="Últimos resultados" action={results.total > results.items.length ? <MoreLink href={`${base}/partidas`}>Ver histórico</MoreLink> : undefined} className="mt-9!">
            <ResultList results={results.items} now={now} />
          </Section>
        )}
      </div>

      <Section title="Membros" action={<MoreLink href={`${base}/membros`}>Convidar</MoreLink>} className="mt-0 min-w-0">
        <MembersStrip groupId={group.id} members={group.members} viewerId={viewer.id} />
      </Section>
    </div>
  )
}

function TableSkeleton() {
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <LoadingNote />
      <div className="grid content-start gap-3">
        <Skeleton className="h-52 rounded-[22px]" />
        <Skeleton className="mt-6 h-18" />
        <Skeleton className="h-18" />
      </div>
      <div className="hidden content-start gap-3 lg:grid">
        {[0, 1, 2, 3].map((row) => (
          <Skeleton key={row} className="h-13" />
        ))}
      </div>
    </div>
  )
}
