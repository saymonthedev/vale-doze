'use client'

import { useRouter } from 'next/navigation'
import { useState, type SubmitEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { loginToEmail, normalizeHandle } from '@/lib/auth'
import { isOffline } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import { PasswordField } from './password-field'

export function LoginForm({ next }: { next: string }) {
  const router = useRouter()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!login || !password) {
      setError('Preencha o login e a senha.')
      return
    }
    setSending(true)
    setError(null)
    const { error: failure } = await createClient().auth.signInWithPassword({ email: loginToEmail(login), password })
    if (failure) {
      setSending(false)
      if (failure.code === 'invalid_credentials') setError('Login ou senha não conferem.')
      else if (failure.status === 429) setError('Muitas tentativas. Espere um minuto e tente de novo.')
      else setError(isOffline(failure) ? 'Sem conexão. Confira a internet e tente de novo.' : 'Não deu para entrar agora. Tente de novo.')
      return
    }
    router.replace(next)
    router.refresh()
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2.5">
      <Field
        surface="carta"
        label="Login"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={login}
        onChange={(event) => setLogin(normalizeHandle(event.target.value))}
      />
      <PasswordField
        surface="carta"
        label="Senha"
        name="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={error}
      />
      <Button type="submit" look="truco" size="lg" loading={sending} className="mt-1 w-full">
        Entrar
      </Button>
    </form>
  )
}
