import { Suspense } from 'react'
import { PlayerCardProvider } from '@/components/player/player-card'
import { getMyGroups } from '@/lib/data/groups'
import { getViewer } from '@/lib/data/viewer'
import { LiveConnection } from '@/lib/live/connection'

export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <PlayerCardProvider>
      <Suspense fallback={null}>
        <Connection />
      </Suspense>
      {children}
    </PlayerCardProvider>
  )
}

async function Connection() {
  const [viewer, groups] = await Promise.all([getViewer(), getMyGroups()])
  return <LiveConnection viewerId={viewer.id} groups={groups.map(({ id, slug, name }) => ({ id, slug, name }))} />
}
