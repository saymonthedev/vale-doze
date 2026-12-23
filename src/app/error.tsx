'use client'

import { Failure } from '@/components/app/failure'
import { PageFrame } from '@/components/app/page'

export default function RootError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <PageFrame className="grid min-h-dvh content-center py-8">
      <Failure error={error} retry={retry} />
    </PageFrame>
  )
}
