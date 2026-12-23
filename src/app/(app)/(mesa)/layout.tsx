import Link from 'next/link'
import { Suspense } from 'react'
import { BottomBar, BottomNav, SideLinks, SideNav } from '@/components/app/nav'
import { Logo } from '@/components/brand/logo'
import { GroupAvatar, PlayerAvatar } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/feedback'
import { getLiveMatches, getMyGroups } from '@/lib/data/groups'
import { getViewer } from '@/lib/data/viewer'

export default function TableLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-7 border-r border-ivory/10 px-4 py-7 lg:flex">
        <Link href="/dashboard" className="ml-1.5 w-fit rounded-xl" aria-label="Vale Doze, início">
          <Logo />
        </Link>
        <Suspense fallback={<SideLinks pathname={null} />}>
          <SideNav />
        </Suspense>
        <Suspense fallback={<SideSkeleton />}>
          <SideGroups />
        </Suspense>
      </aside>
      <div className="min-w-0 pb-[calc(6.5rem+env(safe-area-inset-bottom))] has-[[data-tela-cheia]]:pb-0 lg:pb-16 lg:has-[[data-tela-cheia]]:pb-16">{children}</div>
      <Suspense fallback={<BottomBar pathname={null} />}>
        <BottomNav />
      </Suspense>
    </div>
  )
}

async function SideGroups() {
  const [viewer, groups, live] = await Promise.all([getViewer(), getMyGroups(), getLiveMatches()])
  const playing = new Set(live.map((match) => match.group_id))
  return (
    <>
      <div className="scroll-limpo min-h-0 flex-1 overflow-y-auto">
        {groups.length > 0 && <h2 className="mb-2 px-3.5 type-label text-sm text-fog-dim">Seus grupos</h2>}
        <ul className="flex flex-col gap-0.5">
          {groups.map((group) => (
            <li key={group.id}>
              <Link href={`/grupos/${group.slug}`} className="flex h-12 items-center gap-3 rounded-xl px-3 transition-colors hover:bg-ivory/6">
                <GroupAvatar group={group} className="size-8" />
                <span className="min-w-0 flex-1 truncate text-[0.95rem]">{group.name}</span>
                {playing.has(group.id) && (
                  <span className="size-2 shrink-0 animate-pulso rounded-full bg-copas-light" title="Tem partida rolando">
                    <span className="sr-only">Tem partida rolando</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <Link href="/perfil" className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-ivory/6">
        <PlayerAvatar player={viewer} className="size-10" />
        <span className="min-w-0">
          <span className="block truncate type-label">{viewer.display_name}</span>
          <span className="block truncate text-sm text-fog-dim">@{viewer.tag}</span>
        </span>
      </Link>
    </>
  )
}

function SideSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-2 px-3">
      <Skeleton className="h-9" />
      <Skeleton className="h-9 w-4/5" />
      <Skeleton className="mt-auto h-12" />
    </div>
  )
}
