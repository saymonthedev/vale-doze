import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { PageFrame } from '@/components/app/page'
import { ProfileSkeleton } from '@/components/profile/profile-skeleton'
import { ProfileView } from '@/components/profile/profile-view'
import { requestTime } from '@/lib/data/clock'
import { getProfile } from '@/lib/data/stats'
import { getViewer } from '@/lib/data/viewer'

export const metadata: Metadata = { title: 'Seu perfil' }

export default function OwnProfilePage() {
  return (
    <PageFrame>
      <Suspense fallback={<ProfileSkeleton />}>
        <Content />
      </Suspense>
    </PageFrame>
  )
}

async function Content() {
  const [viewer, now] = await Promise.all([getViewer(), requestTime()])
  const profile = await getProfile(viewer.tag)
  if (!profile) redirect('/sair')
  return <ProfileView profile={profile} viewerId={viewer.id} now={now} />
}
