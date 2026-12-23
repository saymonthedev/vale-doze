import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Look = 'carta' | 'pano' | 'liso' | 'truco' | 'canario' | 'perigo' | 'tinta'
type Size = 'sm' | 'md' | 'lg'

const base =
  'relative inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-xl type-label whitespace-nowrap ' +
  'transition-[transform,background-color,box-shadow,opacity] duration-150 ease-out touch-manipulation ' +
  'disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45'

// A borda de baixo é a espessura da carta: o botão afunda quando apertado.
const looks: Record<Look, string> = {
  carta:
    'bg-ivory text-ink shadow-[0_3px_0_var(--color-ivory-300),0_12px_22px_-14px_rgb(0_0_0/.9)] hover:bg-white active:translate-y-[3px] active:shadow-[0_0_0_var(--color-ivory-300)]',
  truco:
    'bg-copas text-ivory shadow-[0_3px_0_var(--color-copas-dark),0_12px_22px_-14px_rgb(0_0_0/.9)] hover:bg-[#e44537] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-copas-dark)]',
  canario:
    'bg-canary text-ink shadow-[0_3px_0_var(--color-canary-dark),0_12px_22px_-14px_rgb(0_0_0/.9)] hover:bg-[#fbd252] active:translate-y-[3px] active:shadow-[0_0_0_var(--color-canary-dark)]',
  pano: 'bg-felt-700 text-ivory shadow-[inset_0_0_0_1px_rgb(251_247_236/.14)] hover:bg-felt-600 active:bg-felt-800',
  liso: 'text-fog hover:bg-ivory/8 hover:text-ivory active:bg-ivory/12',
  perigo: 'bg-copas/14 text-copas-light shadow-[inset_0_0_0_1px_rgb(255_131_112/.35)] hover:bg-copas/24',
  tinta: 'bg-ink text-ivory shadow-[0_3px_0_#000] hover:bg-[#24302a] active:translate-y-[3px] active:shadow-none',
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-[10px]',
  md: 'h-11 px-4.5 text-[0.95rem]',
  lg: 'h-13 px-6 text-[1.05rem]',
}

export function buttonClass({ look = 'carta', size = 'md', className }: { look?: Look; size?: Size; className?: string } = {}) {
  return cn(base, looks[look], sizes[size], className)
}

type ButtonProps = ComponentProps<'button'> & { look?: Look; size?: Size; loading?: boolean; icon?: ReactNode }

export function Button({ look, size, loading = false, icon, className, children, disabled, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={buttonClass({ look, size, className })} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  )
}

type LinkProps = ComponentProps<typeof Link> & { look?: Look; size?: Size; icon?: ReactNode }

export function ButtonLink({ look, size, icon, className, children, ...props }: LinkProps) {
  return (
    <Link className={buttonClass({ look, size, className })} {...props}>
      {icon}
      {children}
    </Link>
  )
}

/** Botão só de ícone, com área de toque de 44px. O rótulo é obrigatório. */
export function IconButton({
  label,
  children,
  className,
  type = 'button',
  ...props
}: Omit<ComponentProps<'button'>, 'aria-label'> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-grid size-11 shrink-0 place-items-center rounded-full text-[1.35rem] text-fog transition-colors touch-manipulation hover:bg-ivory/8 hover:text-ivory active:bg-ivory/14 disabled:opacity-40',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-[1.15em] animate-spin', className)} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="4" pathLength="120" strokeDasharray="4 6" opacity=".9" />
    </svg>
  )
}
