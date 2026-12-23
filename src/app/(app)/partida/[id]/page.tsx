import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { MatchRoom } from '@/components/match/room/match-room'
import { LoadingNote, Skeleton } from '@/components/ui/feedback'
import { getMyGroups } from '@/lib/data/groups'
import { getRoom } from '@/lib/data/matches'
import { getViewer } from '@/lib/data/viewer'
import { canOpenMatch } from '@/lib/types'

export async function generateMetadata({ params }: PageProps<'/partida/[id]'>): Promise<Metadata> {
  const room = await getRoom((await params).id)
  return { title: room ? (room.match.name ?? `Partida ${room.match.number}`) : 'Partida' }
}

export default function MatchPage({ params }: PageProps<'/partida/[id]'>) {
  return (
    <Suspense fallback={<RoomSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}

async function Content({ params }: Pick<PageProps<'/partida/[id]'>, 'params'>) {
  const { id } = await params
  const [viewer, groups, room] = await Promise.all([getViewer(), getMyGroups(), getRoom(id)])
  const group = groups.find((candidate) => candidate.id === room?.group.id)
  if (!room || !group) notFound()
  return <MatchRoom key={id} room={room} members={group.members} viewerId={viewer.id} groupSlug={group.slug} canOpen={canOpenMatch(group)} />
}

function RoomSkeleton() {
  return (
    <main className="mx-auto flex h-dvh w-full max-w-4xl flex-col px-4 pt-[env(safe-area-inset-top)] pb-4 sm:px-6">
      <LoadingNote>Abrindo a partida</LoadingNote>
      <div className="flex h-14 items-center gap-3">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="h-8 w-40" />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 pt-22 pb-12 sm:gap-5">
        <Skeleton className="h-full rounded-card" />
        <Skeleton className="h-full rounded-card" />
      </div>
      <Skeleton className="h-44" />
    </main>
  )
}
