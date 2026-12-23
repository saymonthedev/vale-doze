'use client'

import { useRouter } from 'next/navigation'
import { useState, type SubmitEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'

/** Aceita o código solto ou o link inteiro colado do WhatsApp. */
export function readInviteCode(text: string) {
  const fromLink = text.match(/convite\/([A-Za-z0-9-]+)/)?.[1]
  return (fromLink ?? text).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
}

export function formatInviteCode(code: string) {
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code
}

export function JoinForm() {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (code.length !== 8) {
      setError('O código tem 8 letras e números.')
      return
    }
    router.push(`/convite/${code}`)
  }

  return (
    <form onSubmit={submit} noValidate className="flex items-start gap-3">
      <Field
        label="Código do convite"
        placeholder="K7MQ-2XRT"
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={formatInviteCode(code)}
        onChange={(event) => {
          setCode(readInviteCode(event.target.value))
          setError(null)
        }}
        error={error}
        className="min-w-0 flex-1"
        inputClassName="type-label tracking-[0.12em]"
      />
      <Button type="submit" look="pano" className="mt-[1.95rem] h-13">
        Entrar
      </Button>
    </form>
  )
}
