import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { Section } from '@/components/app/page'
import { InviteCard } from '@/components/group/invite'
import { LeaveGroup } from '@/components/group/leave-group'
import { MembersList } from '@/components/group/members'
import { LoadingNote, Skeleton } from '@/components/ui/feedback'
import { getGroup, getInviteCode } from '@/lib/data/groups'
import { getViewer } from '@/lib/data/viewer'
import { formatDate, plural } from '@/lib/format'
import { isLeader } from '@/lib/types'

export const metadata: Metadata = { title: 'Membros' }

export default function MembersPage({ params }: PageProps<'/grupos/[slug]/membros'>) {
  return (
    <Suspense fallback={<MembersSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}

async function Content({ params }: Pick<PageProps<'/grupos/[slug]/membros'>, 'params'>) {
  const { slug } = await params
  const group = await getGroup(slug)
  if (!group) notFound()
  const [viewer, code] = await Promise.all([getViewer(), getInviteCode(group.id)])
  const leader = group.members.find((member) => member.role === 'owner')

  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-9 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 max-lg:order-last">
        <Section title={plural(group.members.length, 'participante', 'participantes')}>
          <MembersList groupId={group.id} members={group.members} viewerId={viewer.id} myRole={group.my_role} />
        </Section>
      </div>
      <div className="min-w-0">
        <h2 className="mb-3.5 type-display text-[1.6rem]">Chame a turma</h2>
        <InviteCard key={code} groupId={group.id} groupName={group.name} code={code} canRenew={isLeader(group.my_role)} />
        <div className="mt-7">
          <LeaveGroup group={group} viewerId={viewer.id} />
          {leader && leader.id !== viewer.id && <p className="mt-4 text-[0.95rem] text-fog">Só {leader.display_name}, que lidera o grupo, edita o nome e a foto.</p>}
          <p className="mt-4 text-sm text-fog-dim">
            Criado {group.creator && `por ${group.creator} `}em {formatDate(group.created_at)}.
          </p>
        </div>
      </div>
    </div>
  )
}

function MembersSkeleton() {
  return (
    <div className="grid gap-x-12 gap-y-9 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <LoadingNote />
      <div className="grid content-start gap-3 max-lg:order-last">
        {[0, 1, 2, 3, 4].map((row) => (
          <Skeleton key={row} className="h-15" />
        ))}
      </div>
      <Skeleton className="h-52 rounded-[20px]" />
    </div>
  )
}
