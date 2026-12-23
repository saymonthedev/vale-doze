'use client'

import { useRouter } from 'next/navigation'
import { useActionState, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { loginToEmail, normalizeHandle } from '@/lib/auth'
import { isOffline } from '@/lib/errors'
import { safeNext } from '@/lib/site'
import { createClient } from '@/lib/supabase/client'
import { PasswordField } from './password-field'

/**
 * Como action, e não onSubmit: se a pessoa tocar em Entrar antes de a página acordar, o
 * React guarda o envio e continua depois. A senha nunca vai parar no endereço.
 */
export function LoginForm() {
  const router = useRouter()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [error, enter, entering] = useActionState(async (_previous: string | null, form: FormData) => {
    const username = normalizeHandle(String(form.get('username') ?? ''))
    const secret = String(form.get('password') ?? '')
    if (!username || !secret) return 'Preencha o login e a senha.'
    const { error: failure } = await createClient().auth.signInWithPassword({ email: loginToEmail(username), password: secret })
    if (failure) {
      if (failure.code === 'invalid_credentials') return 'Login ou senha não conferem.'
      if (failure.status === 429) return 'Muitas tentativas. Espere um minuto e tente de novo.'
      return isOffline(failure) ? 'Sem conexão. Confira a internet e tente de novo.' : 'Não deu para entrar agora. Tente de novo.'
    }
    router.replace(safeNext(new URLSearchParams(window.location.search).get('next')))
    router.refresh()
    return null
  }, null)

  return (
    <form action={enter} noValidate className="flex flex-col gap-2.5">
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
      <Button type="submit" look="truco" size="lg" loading={entering} className="mt-1 w-full">
        Entrar
      </Button>
    </form>
  )
}
