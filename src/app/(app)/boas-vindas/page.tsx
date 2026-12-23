import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Welcome } from '@/components/profile/welcome'
import { LoadingNote, Skeleton } from '@/components/ui/feedback'
import { getViewer } from '@/lib/data/viewer'
import { safeNext } from '@/lib/site'

export const metadata: Metadata = { title: 'Monte seu truqueiro' }

export default function WelcomePage({ searchParams }: PageProps<'/boas-vindas'>) {
  return (
    <Suspense fallback={<WelcomeSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  )
}

async function Content({ searchParams }: Pick<PageProps<'/boas-vindas'>, 'searchParams'>) {
  const [viewer, { next }] = await Promise.all([getViewer(), searchParams])
  return <Welcome viewer={viewer} next={safeNext(next)} />
}

function WelcomeSkeleton() {
  return (
    <div className="mx-auto grid max-w-5xl gap-6 px-5 pt-6 lg:grid-cols-[19rem_1fr] lg:gap-14 lg:pt-14">
      <LoadingNote />
      <Skeleton className="mx-auto aspect-[5/7] w-[min(44vw,12.5rem)] lg:w-full" />
      <div className="grid gap-4">
        <Skeleton className="h-11 w-full" />
        <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="aspect-square" />
          ))}
        </div>
      </div>
    </div>
  )
}
