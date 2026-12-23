import { cn } from '@/lib/cn'
import { Chip } from './chip'

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span aria-hidden="true" className="contents">
        <Chip tone="copas" className="size-9 drop-shadow-[0_3px_5px_rgb(0_0_0/.45)]">
          12
        </Chip>
      </span>
      <span className={cn('type-display text-[1.7rem] tracking-tight', compact && 'sr-only')}>Vale Doze</span>
    </span>
  )
}
