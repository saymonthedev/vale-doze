'use client'

import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Escolha única entre poucas opções, todas à vista. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
  scroll = false,
}: {
  label: string
  options: readonly { value: T; label: ReactNode }[]
  value: T
  onChange: (value: T) => void
  className?: string
  /** Rola na horizontal quando não cabe, em vez de espremer. */
  scroll?: boolean
}) {
  const name = useId()
  return (
    <fieldset
      className={cn(
        'flex min-w-0 gap-1 rounded-[14px] bg-felt-950/55 p-1 shadow-[inset_0_0_0_1px_rgb(251_247_236/.09)]',
        scroll && 'scroll-limpo max-w-full overflow-x-auto',
        className,
      )}
    >
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            'relative flex h-10.5 cursor-pointer items-center justify-center rounded-[10px] px-3.5 type-label text-[0.95rem] whitespace-nowrap text-fog transition-colors duration-150 hover:text-ivory',
            'has-checked:bg-ivory has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-canary',
            scroll ? 'shrink-0' : 'flex-1',
          )}
        >
          <input type="radio" name={name} value={option.value} checked={option.value === value} onChange={() => onChange(option.value)} className="absolute inset-0 cursor-pointer appearance-none opacity-0" />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}
