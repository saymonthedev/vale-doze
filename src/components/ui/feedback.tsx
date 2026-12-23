import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function Skeleton({ className }: { className?: string }) {
  return <span className={cn('block animate-brilho rounded-xl bg-felt-700', className)} aria-hidden="true" />
}

export function LoadingNote({ children = 'Carregando' }: { children?: ReactNode }) {
  return (
    <p className="sr-only" role="status">
      {children}
    </p>
  )
}

/** Tela sem nada ainda: diz o que falta e oferece o próximo passo. */
export function EmptyState({
  art,
  title,
  heading: Heading = 'h2',
  children,
  action,
  className,
}: {
  art?: ReactNode
  title: string
  /** h1 quando a tela inteira é isto. */
  heading?: 'h1' | 'h2'
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('pano-linha flex flex-col items-center rounded-[20px] bg-felt-850 px-7 py-10 text-center', className)}>
      {art && <div className="mb-5">{art}</div>}
      <Heading className="type-display text-[1.75rem]">{title}</Heading>
      {children && <p className="mt-2.5 max-w-[38ch] text-fog">{children}</p>}
      {action && <div className="relative z-1 mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  )
}

export function Notice({ tone = 'erro', children, className }: { tone?: 'erro' | 'aviso' | 'ok'; children: ReactNode; className?: string }) {
  return (
    <p
      role={tone === 'erro' ? 'alert' : 'status'}
      className={cn(
        'rounded-xl px-4 py-3 text-[0.95rem] leading-snug',
        tone === 'erro' && 'bg-copas/16 text-[#ffc4ba] shadow-[inset_0_0_0_1px_rgb(255_140_122/.35)]',
        tone === 'aviso' && 'bg-canary/12 text-[#fbe3a0] shadow-[inset_0_0_0_1px_rgb(244_197_49/.32)]',
        tone === 'ok' && 'bg-online/12 text-[#bff0c6] shadow-[inset_0_0_0_1px_rgb(127_224_143/.3)]',
        className,
      )}
    >
      {children}
    </p>
  )
}
