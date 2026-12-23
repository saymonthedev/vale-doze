import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Número grande com a unidade embaixo, como em placar. */
export function Figure({ value, label, tone, className }: { value: ReactNode; label: ReactNode; tone?: 'canario' | 'copas'; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col-reverse justify-end', className)}>
      <dt className="mt-1 text-[0.95rem] leading-snug text-fog">{label}</dt>
      <dd className={cn('type-display text-[2.6rem] tabular', tone === 'canario' && 'text-canary', tone === 'copas' && 'text-copas-light')}>{value}</dd>
    </div>
  )
}
