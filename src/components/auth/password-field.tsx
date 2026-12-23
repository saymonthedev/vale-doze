'use client'

import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react/dist/ssr'
import { useState, type ComponentProps } from 'react'
import { Field } from '@/components/ui/field'

export function PasswordField(props: Omit<ComponentProps<typeof Field>, 'type' | 'suffix'>) {
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeSlashIcon : EyeIcon
  return (
    <Field
      {...props}
      type={visible ? 'text' : 'password'}
      suffix={
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Esconder senha' : 'Mostrar senha'}
          aria-pressed={visible}
          className="mr-1 grid size-11 shrink-0 place-items-center rounded-[10px] text-xl opacity-70 transition-opacity hover:opacity-100"
        >
          <Icon weight="bold" />
        </button>
      }
    />
  )
}
