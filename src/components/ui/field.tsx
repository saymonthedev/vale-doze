'use client'

import { useEffectEvent, useId, useLayoutEffect, useRef, type ChangeEvent, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Surface = 'pano' | 'carta'

const control: Record<Surface, string> = {
  pano: 'bg-felt-950/55 text-ivory placeholder:text-fog-dim shadow-[inset_0_0_0_1.5px_rgb(251_247_236/.16)] focus-within:shadow-[inset_0_0_0_2px_var(--color-canary)]',
  carta:
    'bg-white text-ink placeholder:text-[#8b948f] shadow-[inset_0_0_0_1.5px_rgb(22_32_27/.22)] focus-within:shadow-[inset_0_0_0_2px_var(--color-felt-500)]',
}

export function Field({
  label,
  hint,
  error,
  prefix,
  suffix,
  surface = 'pano',
  className,
  inputClassName,
  optional,
  ...props
}: Omit<ComponentProps<'input'>, 'prefix'> & {
  label: string
  hint?: ReactNode
  error?: string | null
  prefix?: ReactNode
  suffix?: ReactNode
  surface?: Surface
  inputClassName?: string
  optional?: boolean
}) {
  const id = useId()
  const describedBy = hint || error ? `${id}-d` : undefined
  const input = useRef<HTMLInputElement>(null)

  // Em internet lenta dá para digitar antes de a página acordar, e o gerenciador de senhas
  // também preenche cedo. Sem isto, o texto sumiria assim que ela acordasse.
  const keepTyped = useEffectEvent(() => {
    const typed = input.current
    if (!typed || typeof props.value !== 'string' || typed.value === props.value) return
    props.onChange?.({ target: typed, currentTarget: typed } as ChangeEvent<HTMLInputElement>)
  })
  useLayoutEffect(() => keepTyped(), [])

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className={cn('type-label text-[0.95rem]', surface === 'carta' ? 'text-ink' : 'text-ivory')}>
        {label}
        {optional && <span className={cn('ml-1.5 font-normal', surface === 'carta' ? 'text-ink-soft' : 'text-fog-dim')}>opcional</span>}
      </label>
      <div
        className={cn(
          'flex h-13 items-center rounded-xl transition-shadow duration-150',
          control[surface],
          error && 'shadow-[inset_0_0_0_2px_var(--color-copas)]!',
        )}
      >
        {prefix && <span className={cn('pl-4 text-lg', surface === 'carta' ? 'text-ink-soft' : 'text-fog-dim')}>{prefix}</span>}
        <input
          ref={input}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn('h-full min-w-0 flex-1 rounded-xl bg-transparent px-4 text-[1.05rem] outline-none', prefix && 'pl-1', inputClassName)}
          {...props}
        />
        {suffix}
      </div>
      <p
        id={describedBy}
        className={cn(
          'min-h-5 text-sm leading-snug',
          error ? (surface === 'carta' ? 'font-semibold text-copas-dark' : 'font-semibold text-copas-light') : surface === 'carta' ? 'text-ink-soft' : 'text-fog',
        )}
        role={error ? 'alert' : undefined}
      >
        {error || hint}
      </p>
    </div>
  )
}

/** Lista nativa: no celular abre o seletor do próprio aparelho, que é o mais rápido de usar. */
export function Select({ label, className, children, hideLabel, ...props }: ComponentProps<'select'> & { label: string; hideLabel?: boolean }) {
  const id = useId()
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className={cn('type-label text-sm text-fog', hideLabel && 'sr-only')}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          className="h-11 w-full appearance-none truncate rounded-xl bg-felt-800 pr-9 pl-3.5 text-[0.95rem] text-ivory shadow-[inset_0_0_0_1px_rgb(251_247_236/.14)] transition-colors hover:bg-felt-700"
          {...props}
        >
          {children}
        </select>
        <svg viewBox="0 0 16 16" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-fog" aria-hidden="true">
          <path d="m3.5 6 4.5 4.5L12.5 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  )
}

export function Switch({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (checked: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label className={cn('flex cursor-pointer items-center justify-between gap-4 py-1', disabled && 'cursor-default opacity-60')}>
      <span>
        <span className="block type-label text-[0.95rem]">{label}</span>
        {hint && <span className="mt-0.5 block text-sm text-fog">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span
        aria-hidden="true"
        className="relative h-7 w-12 shrink-0 rounded-full bg-felt-950 shadow-[inset_0_0_0_1.5px_rgb(251_247_236/.2)] transition-colors duration-200 peer-checked:bg-felt-400 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-canary after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-ivory after:shadow after:transition-transform after:duration-200 after:ease-carta peer-checked:after:translate-x-5"
      />
    </label>
  )
}
