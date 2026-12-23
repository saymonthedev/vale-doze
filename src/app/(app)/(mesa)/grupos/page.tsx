import { PlusIcon } from '@phosphor-icons/react/dist/ssr'
import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PageFrame, PageTitle, Section } from '@/components/app/page'
import { GroupRow } from '@/components/group/group-row'
import { JoinForm } from '@/components/group/join-form'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, LoadingNote, Skeleton } from '@/components/ui/feedback'
import { getLiveMatches, getMyGroups } from '@/lib/data/groups'

export const metadata: Metadata = { title: 'Grupos' }

export default function GroupsPage() {
  return (
    <PageFrame narrow>
      <PageTitle
        action={
          <ButtonLink href="/grupos/novo" icon={<PlusIcon weight="bold" />}>
            Criar grupo
          </ButtonLink>
        }
      >
        Grupos
      </PageTitle>
      <Suspense fallback={<ListSkeleton />}>
        <List />
      </Suspense>
      <Section title="Entrar com código" className="mt-10!">
        <JoinForm />
      </Section>
    </PageFrame>
  )
}

async function List() {
  const [groups, live] = await Promise.all([getMyGroups(), getLiveMatches()])
  if (groups.length === 0) {
    return (
      <EmptyState title="Você ainda não tem grupo">
        Crie um e mande o link para a turma, ou cole aqui embaixo o código que te passaram.
      </EmptyState>
    )
  }
  return (
    <ul className="grid gap-2.5">
      {groups.map((group) => (
        <GroupRow key={group.id} group={group} live={live.filter((match) => match.group_id === group.id).length} />
      ))}
    </ul>
  )
}

function ListSkeleton() {
  return (
    <div className="grid gap-2.5">
      <LoadingNote />
      {[0, 1, 2].map((row) => (
        <Skeleton key={row} className="h-[5.25rem] rounded-2xl" />
      ))}
    </div>
  )
}
