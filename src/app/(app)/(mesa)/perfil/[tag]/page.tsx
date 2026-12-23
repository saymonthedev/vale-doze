import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { BackButton } from '@/components/app/back-button'
import { PageFrame } from '@/components/app/page'
import { ProfileSkeleton } from '@/components/profile/profile-skeleton'
import { ProfileView } from '@/components/profile/profile-view'
import { requestTime } from '@/lib/data/clock'
import { getProfile } from '@/lib/data/stats'
import { getViewer } from '@/lib/data/viewer'

export async function generateMetadata({ params }: PageProps<'/perfil/[tag]'>): Promise<Metadata> {
  return { title: `@${decodeURIComponent((await params).tag).replace(/^@/, '')}` }
}

export default function ProfilePage({ params }: PageProps<'/perfil/[tag]'>) {
  return (
    <PageFrame>
      <Suspense fallback={<ProfileSkeleton />}>
        <Content params={params} />
      </Suspense>
    </PageFrame>
  )
}

async function Content({ params }: Pick<PageProps<'/perfil/[tag]'>, 'params'>) {
  const [{ tag }, viewer, now] = await Promise.all([params, getViewer(), requestTime()])
  const profile = await getProfile(decodeURIComponent(tag))
  if (!profile) notFound()
  return <ProfileView profile={profile} viewerId={viewer.id} now={now} back={<BackButton />} />
}
