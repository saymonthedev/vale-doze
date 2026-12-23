'use client'

import { Failure } from '@/components/app/failure'
import { PageFrame } from '@/components/app/page'

export default function TableError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <PageFrame>
      <Failure error={error} retry={retry} />
    </PageFrame>
  )
}
