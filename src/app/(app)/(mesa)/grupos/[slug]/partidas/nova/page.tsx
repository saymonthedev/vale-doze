import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { PageFrame, PageTitle } from '@/components/app/page'
import { NewMatch } from '@/components/match/new-match'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, LoadingNote, Skeleton } from '@/components/ui/feedback'
import { getGroup, getLiveMatches } from '@/lib/data/groups'
import { getViewer } from '@/lib/data/viewer'
import { canOpenMatch } from '@/lib/types'

export const metadata: Metadata = { title: 'Nova partida' }

export default function NewMatchPage({ params, searchParams }: PageProps<'/grupos/[slug]/partidas/nova'>) {
  return (
    <PageFrame>
      <Suspense fallback={<NewMatchSkeleton />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </PageFrame>
  )
}

async function Content({ params, searchParams }: PageProps<'/grupos/[slug]/partidas/nova'>) {
  const [{ slug }, { jogadores }] = await Promise.all([params, searchParams])
  const group = await getGroup(slug)
  if (!group) notFound()
  const [viewer, everyLive] = await Promise.all([getViewer(), getLiveMatches()])
  const live = everyLive.filter((match) => match.group_id === group.id)

  // "Trocar duplas" depois de uma partida traz os quatro já escolhidos.
  const again = typeof jogadores === 'string' ? jogadores.split(',') : []
  const members = new Set(group.members.map((member) => member.id))
  const seats = again.length === 4 && new Set(again).size === 4 && again.every((id) => members.has(id)) ? again : [viewer.id, null, null, null]

  return (
    <>
      <PageTitle back={{ href: `/grupos/${slug}`, label: group.name }} subtitle="Você marca os pontos e o grupo assiste ao vivo.">
        Nova partida
      </PageTitle>
      {!canOpenMatch(group) ? (
        <EmptyState title="Só o líder e os admins criam partidas" action={<ButtonLink href={`/grupos/${slug}`}>Voltar para o grupo</ButtonLink>}>
          Foi o líder deste grupo que preferiu assim. Chame um deles.
        </EmptyState>
      ) : group.members.length < 4 ? (
        <EmptyState
          title={group.members.length === 3 ? 'Falta um para o truco' : `Faltam ${4 - group.members.length} para o truco`}
          action={
            <ButtonLink href={`/grupos/${slug}/membros`} size="lg">
              Convidar a turma
            </ButtonLink>
          }
        >
          Truco é de quatro. Mande o link do grupo e volte aqui.
        </EmptyState>
      ) : (
        <NewMatch key={again.join()} groupId={group.id} members={group.members} live={live} viewerId={viewer.id} initialSeats={seats} />
      )}
    </>
  )
}

function NewMatchSkeleton() {
  return (
    <>
      <LoadingNote />
      <Skeleton className="h-6 w-32" />
      <Skeleton className="mt-4 h-11 w-60" />
      <div className="mt-8 grid gap-14 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <Skeleton className="mx-auto aspect-square w-full max-w-[21rem] rounded-[34%] lg:max-w-none" />
        <div className="grid grid-cols-4 content-start gap-4 sm:grid-cols-5">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="mx-auto size-15 rounded-full" />
          ))}
        </div>
      </div>
    </>
  )
}
