'use client'

import { CheckCircleIcon } from '@phosphor-icons/react/dist/ssr'
import { useEffect, useState } from 'react'
import { Spinner } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { LOGIN_PATTERN, normalizeHandle } from '@/lib/auth'
import { createClient } from '@/lib/supabase/client'

export type Identity = { name: string; tag: string }
export type IdentityErrors = { name?: string; tag?: string }

export function checkIdentity({ name, tag }: Identity): IdentityErrors {
  const errors: IdentityErrors = {}
  const length = [...name.trim()].length
  if (length < 2 || length > 24) errors.name = 'O apelido vai de 2 a 24 letras.'
  if (!LOGIN_PATTERN.test(tag)) errors.tag = 'Use de 3 a 20 letras, números ou _.'
  return errors
}

export function IdentityFields({
  value,
  onChange,
  currentTag,
  errors,
}: {
  value: Identity
  onChange: (value: Identity) => void
  /** Tag que já é da pessoa: não precisa checar. */
  currentTag: string
  errors: IdentityErrors
}) {
  const [checked, setChecked] = useState<{ tag: string; free: boolean } | null>(null)
  const { tag } = value
  const mine = tag === currentTag
  const valid = LOGIN_PATTERN.test(tag)
  const result = checked?.tag === tag ? checked : null

  useEffect(() => {
    if (mine || !valid) return
    const timer = setTimeout(async () => {
      const { data, error } = await createClient().rpc('tag_available', { p_tag: tag })
      if (!error) setChecked({ tag, free: Boolean(data) })
    }, 350)
    return () => clearTimeout(timer)
  }, [tag, mine, valid])

  return (
    <div className="flex flex-col gap-2.5">
      <Field
        label="Apelido"
        hint="Como a turma te chama."
        maxLength={24}
        autoComplete="off"
        value={value.name}
        onChange={(event) => onChange({ ...value, name: event.target.value })}
        error={errors.name}
      />
      <Field
        label="Nome de usuário"
        prefix="@"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={tag}
        onChange={(event) => onChange({ ...value, tag: normalizeHandle(event.target.value) })}
        error={errors.tag ?? (result && !result.free ? `@${tag} já é de outra pessoa.` : null)}
        hint={result?.free ? `@${tag} está livre.` : 'Só seu. É assim que o grupo te encontra.'}
        suffix={
          !mine &&
          valid && (
            <span className="mr-3.5 grid size-6 place-items-center text-xl" aria-hidden="true">
              {!result ? <Spinner className="text-fog" /> : result.free && <CheckCircleIcon weight="fill" className="text-online" />}
            </span>
          )
        }
      />
    </div>
  )
}
