import type { ReactNode } from 'react'
import { PlayingCard } from '@/components/brand/playing-card'
import { EmptyState } from '@/components/ui/feedback'

/** Página que não existe ou não abriu: o que houve e por onde seguir. */
export function Stray({ mark, title, action, children }: { mark: '?' | '!'; title: string; action: ReactNode; children: ReactNode }) {
  const corner = 'top-2 left-2 last:right-2 last:bottom-2'
  return (
    <EmptyState
      className="mx-auto max-w-2xl"
      art={
        <span className="flex justify-center" aria-hidden="true">
          <PlayingCard suit="paus" className="h-28 w-20 -rotate-9 text-sm" indexClassName={corner} />
          <PlayingCard suit="copas" className="-ml-10 grid h-28 w-20 rotate-7 place-items-center text-sm" indexClassName={corner}>
            <span className="type-display text-[3.4rem] text-copas">{mark}</span>
          </PlayingCard>
        </span>
      }
      title={title}
      heading="h1"
      action={action}
    >
      {children}
    </EmptyState>
  )
}
