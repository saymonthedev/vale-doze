import { PageFrame } from '@/components/app/page'
import { MatchNotFound } from '@/components/match/match-not-found'

export default function NotFound() {
  return (
    <PageFrame className="grid min-h-dvh content-center py-8">
      <MatchNotFound />
    </PageFrame>
  )
}
