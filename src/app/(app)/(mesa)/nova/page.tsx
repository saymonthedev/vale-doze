import type { Metadata } from 'next'
import { CaretRightIcon } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { PageFrame, PageTitle } from '@/components/app/page'
import { GroupAvatar } from '@/components/ui/avatar'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, LoadingNote, Skeleton } from '@/components/ui/feedback'
import { getMyGroups } from '@/lib/data/groups'
import { canOpenMatch } from '@/lib/types'

export const metadata: Metadata = { title: 'Nova partida' }

export default function ChooseGroupPage() {
  return (
    <PageFrame narrow>
      <PageTitle subtitle="A partida conta para o ranking de um grupo só.">Em qual grupo?</PageTitle>
      <Suspense fallback={<Loading />}>
        <Choices />
      </Suspense>
    </PageFrame>
  )
}

async function Choices() {
  const groups = await getMyGroups()
  if (groups.length === 1) redirect(`/grupos/${groups[0].slug}/partidas/nova`)
  if (groups.length === 0) {
    return (
      <EmptyState
        title="Primeiro, um grupo"
        action={
          <>
            <ButtonLink href="/grupos/novo">Criar grupo</ButtonLink>
            <ButtonLink href="/grupos" look="pano">
              Entrar com código
            </ButtonLink>
          </>
        }
      >
        Crie o seu ou entre no da turma. As partidas acontecem lá dentro.
      </EmptyState>
    )
  }
  return (
    <ul className="grid gap-2.5">
      {groups.map((group) => {
        const missing = 4 - group.members.length
        return (
          <li key={group.id}>
            <Link href={`/grupos/${group.slug}/partidas/nova`} className="flex items-center gap-4 rounded-2xl bg-felt-850 p-3.5 transition-colors hover:bg-felt-800">
              <GroupAvatar group={group} className="size-14" />
              <span className="min-w-0 flex-1">
                <span className="block truncate type-label text-[1.1rem]">{group.name}</span>
                <span className="block text-[0.95rem] text-fog">
                  {!canOpenMatch(group) ? 'Só o líder e os admins criam partidas' : missing > 0 ? `Falta${missing === 1 ? '' : 'm'} ${missing} para jogar` : `${group.members.length} pessoas`}
                </span>
              </span>
              <CaretRightIcon weight="bold" className="text-lg text-fog-dim" aria-hidden="true" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function Loading() {
  return (
    <div className="grid gap-2.5">
      <LoadingNote />
      <Skeleton className="h-[5.25rem] rounded-2xl" />
      <Skeleton className="h-[5.25rem] rounded-2xl" />
    </div>
  )
}
