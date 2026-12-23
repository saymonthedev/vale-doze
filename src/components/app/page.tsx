import { ArrowLeftIcon } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function PageFrame({ children, className, narrow = false }: { children: ReactNode; className?: string; narrow?: boolean }) {
  return (
    <main className={cn('mx-auto w-full px-4 pt-[max(1.1rem,env(safe-area-inset-top))] sm:px-6 lg:px-10 lg:pt-10', narrow ? 'max-w-2xl' : 'max-w-6xl', className)}>
      {children}
    </main>
  )
}

export function PageTitle({ children, back, action, subtitle }: { children: ReactNode; back?: { href: string; label: string }; action?: ReactNode; subtitle?: ReactNode }) {
  return (
    <header className="mb-6">
      {back && (
        <Link href={back.href} className="-ml-1 mb-2 inline-flex h-11 items-center gap-2 rounded-lg pr-3 pl-1 type-label text-[0.95rem] text-fog transition-colors hover:text-ivory">
          <ArrowLeftIcon weight="bold" className="text-lg" aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="type-display text-[2.6rem] break-words lg:text-[3.4rem]">{children}</h1>
          {subtitle && <p className="mt-2 text-fog">{subtitle}</p>}
        </div>
        {action}
      </div>
    </header>
  )
}

export function Section({ title, action, children, className, id }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={cn('mt-9 first:mt-0', className)} aria-labelledby={id}>
      <div className="mb-3.5 flex min-h-8 items-end justify-between gap-4">
        <h2 id={id} className="type-display text-[1.6rem]">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="-my-2 shrink-0 rounded-md py-2 type-label text-[0.95rem] text-fog underline decoration-ivory/25 underline-offset-4 transition-colors hover:text-ivory hover:decoration-ivory">
      {children}
    </Link>
  )
}
