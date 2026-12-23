import Link from 'next/link'
import type { ReactNode } from 'react'
import { Logo } from '@/components/brand/logo'
import { CardIndex } from '@/components/brand/playing-card'
import type { Suit } from '@/lib/avatar/options'

/** A entrada da casa: o formulário é uma carta em cima da mesa. */
export function AuthCard({ suit, rank, title, subtitle, children, footer }: { suit: Suit; rank: string; title: string; subtitle: ReactNode; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:justify-center">
      <header>
        <Link href="/" className="block rounded-xl">
          <Logo />
          <span className="sr-only">, página inicial</span>
        </Link>
      </header>
      <main className="mt-6 w-full max-w-[25.5rem]">
        <div className="relative">
          {/* As cartas de baixo do monte. */}
          <span className="absolute inset-0 origin-bottom-left rotate-[2.2deg] rounded-[20px] bg-ivory-300" aria-hidden="true" />
          <span className="absolute inset-0 origin-bottom-right rotate-[-1.4deg] rounded-[20px] bg-ivory-200" aria-hidden="true" />
          <div className="relative animate-chegar rounded-[20px] bg-ivory px-6 pt-6 pb-5 text-ink shadow-card sm:px-8 sm:pt-8 sm:pb-6">
            <CardIndex suit={suit} rank={rank} className="absolute top-5 right-5 text-xl" />
            <h1 className="type-display pr-12 text-[2.6rem]">{title}</h1>
            <p className="mt-2 mb-6 pr-10 text-ink-soft">{subtitle}</p>
            {children}
          </div>
        </div>
        <p className="mt-8 text-center text-fog">{footer}</p>
      </main>
    </div>
  )
}
