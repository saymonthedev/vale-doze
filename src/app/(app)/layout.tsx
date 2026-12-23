import { Suspense } from 'react'
import { PlayerCardProvider } from '@/components/player/player-card'
import { getLiveMatches, getMyGroups } from '@/lib/data/groups'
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
  const [viewer, groups, live] = await Promise.all([getViewer(), getMyGroups(), getLiveMatches()])
  return <LiveConnection viewerId={viewer.id} groups={groups.map(({ id, slug, name }) => ({ id, slug, name }))} liveIds={live.map(({ id }) => id)} />
}
