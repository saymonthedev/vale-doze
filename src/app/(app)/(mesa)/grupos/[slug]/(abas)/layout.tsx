import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { TabLinks, Tabs } from '@/components/app/nav'
import { PageFrame } from '@/components/app/page'
import { OnlineFaces } from '@/components/group/presence'
import { GroupAvatar } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/feedback'
import { getGroup } from '@/lib/data/groups'
import { isLeader } from '@/lib/types'

export default function GroupLayout({ children, params }: LayoutProps<'/grupos/[slug]'>) {
  return (
    <PageFrame>
      <Suspense fallback={<HeaderSkeleton />}>
        <Header params={params} />
      </Suspense>
      <div className="pt-6">{children}</div>
    </PageFrame>
  )
}

async function Header({ params }: Pick<LayoutProps<'/grupos/[slug]'>, 'params'>) {
  const { slug } = await params
  const group = await getGroup(slug)
  if (!group) notFound()
  const base = `/grupos/${slug}`
  return (
    <>
      <header className="flex items-center gap-4 pb-3 lg:gap-6 lg:pb-5">
        <GroupAvatar group={group} className="size-16 lg:size-22" />
        <div className="min-w-0 flex-1">
          <h1 className="type-display text-[2.1rem] break-words lg:text-[3.2rem]">{group.name}</h1>
          <div className="mt-2">
            <OnlineFaces groupId={group.id} members={group.members} />
          </div>
        </div>
      </header>
      <Tabs
        label="Seções do grupo"
        items={[
          { href: base, label: 'Ao vivo' },
          { href: `${base}/dashboard`, label: 'Ranking' },
          { href: `${base}/partidas`, label: 'Histórico' },
          { href: `${base}/membros`, label: 'Membros' },
          ...(isLeader(group.my_role) ? [{ href: `${base}/editar`, label: <>Editar<span className="sr-only"> grupo</span></> }] : []),
        ]}
      />
    </>
  )
}

function HeaderSkeleton() {
  return (
    <>
      <div className="flex items-center gap-4 pb-3 lg:gap-6 lg:pb-5">
        <Skeleton className="size-16 rounded-[28%] lg:size-22" />
        <div className="grid gap-3">
          <Skeleton className="h-8 w-44 lg:h-11 lg:w-72" />
          <Skeleton className="h-6 w-32" />
        </div>
      </div>
      <TabLinks
        label="Seções do grupo"
        pathname={null}
        items={['Ao vivo', 'Ranking', 'Histórico', 'Membros'].map((label) => ({ href: `#${label}`, label }))}
      />
    </>
  )
}
