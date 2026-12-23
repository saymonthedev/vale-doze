'use client'

import { CheckCircleIcon } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect, useState } from 'react'
import { Button, Spinner } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { LOGIN_PATTERN, PASSWORD_MIN, loginToEmail, normalizeHandle } from '@/lib/auth'
import { isOffline } from '@/lib/errors'
import { safeNext } from '@/lib/site'
import { createClient } from '@/lib/supabase/client'
import { PATIENCE_MS } from '@/lib/supabase/patience'
import { PasswordField } from './password-field'

type Availability = { login: string; free: boolean } | null
type Refusal = { code: string; message: string }

const OFFLINE = 'Sem conexão. Confira a internet e tente de novo.'

/** Pede a conta à função de cadastro. Devolve o motivo quando ela recusa; sem resposta, dá erro. */
async function requestAccount(login: string, password: string): Promise<Refusal | null> {
  const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/cadastro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
    body: JSON.stringify({ login, password }),
    signal: AbortSignal.timeout(PATIENCE_MS),
  })
  if (response.ok) return null
  const { error } = (await response.json().catch(() => ({}))) as { error?: Refusal }
  return error ?? { code: 'unavailable', message: 'Não deu para criar a conta agora. Tente de novo.' }
}

/** Como na entrada: action, para o envio funcionar mesmo antes de a página acordar. */
export function SignupForm() {
  const router = useRouter()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [availability, setAvailability] = useState<Availability>(null)
  const [errors, setErrors] = useState<{ login?: string; password?: string; form?: string }>({})
  /** Login de um envio que ficou sem resposta: a conta pode ter sido criada mesmo assim. */
  const [unanswered, setUnanswered] = useState<string | null>(null)

  const valid = LOGIN_PATTERN.test(login)
  const checked = availability?.login === login ? availability : null
  // Depois de um envio sem resposta, "em uso" pode ser a própria pessoa: quem responde é o servidor.
  const taken = checked?.free === false && unanswered !== login

  useEffect(() => {
    if (!valid) return
    const timer = setTimeout(async () => {
      const { data, error } = await createClient().rpc('login_available', { p_login: login })
      if (!error) setAvailability({ login, free: Boolean(data) })
    }, 350)
    return () => clearTimeout(timer)
  }, [login, valid])

  async function create(form: FormData) {
    const username = normalizeHandle(String(form.get('username') ?? ''))
    const secret = String(form.get('new-password') ?? '')
    const problems: typeof errors = {}
    if (!LOGIN_PATTERN.test(username)) problems.login = 'Use de 3 a 20 letras, números ou _.'
    else if (taken) problems.login = 'Esse login já está em uso.'
    if (secret.length < PASSWORD_MIN) problems.password = `A senha precisa de pelo menos ${PASSWORD_MIN} caracteres.`
    else if (secret.toLowerCase() === username) problems.password = 'A senha não pode ser igual ao login.'
    setErrors(problems)
    if (problems.login || problems.password) return

    const next = safeNext(new URLSearchParams(window.location.search).get('next'))
    const refusal = await requestAccount(username, secret).catch(() => 'unanswered' as const)
    if (refusal === 'unanswered') {
      setUnanswered(username)
      setErrors({ form: OFFLINE })
      return
    }
    const mine = refusal?.code === 'login_taken' && unanswered === username
    if (refusal && !mine) {
      const field = refusal.code === 'login_taken' || refusal.code === 'invalid_login' ? 'login' : refusal.code === 'weak_password' ? 'password' : 'form'
      setErrors({ [field]: refusal.message })
      return
    }

    const { error } = await createClient().auth.signInWithPassword({ email: loginToEmail(username), password: secret })
    if (error && isOffline(error)) {
      setUnanswered(username)
      setErrors({ form: OFFLINE })
      return
    }
    if (error && refusal) {
      // Não era a conta desta pessoa: o login já tinha dono.
      setErrors({ login: refusal.message })
      return
    }
    if (error) {
      // A conta existe; só a entrada automática falhou.
      router.replace(`/login?next=${encodeURIComponent('/boas-vindas')}`)
      return
    }
    router.replace(`/boas-vindas${next === '/dashboard' ? '' : `?next=${encodeURIComponent(next)}`}`)
    router.refresh()
  }
  const [, submit, sending] = useActionState(async (_previous: null, form: FormData) => {
    await create(form)
    return null
  }, null)

  return (
    <form action={submit} noValidate className="flex flex-col gap-2.5">
      <Field
        surface="carta"
        label="Login"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={login}
        onChange={(event) => {
          setLogin(normalizeHandle(event.target.value))
          setErrors({})
        }}
        error={errors.login ?? (taken ? 'Esse login já está em uso.' : null)}
        hint={checked?.free ? `${login} está livre.` : 'Só você vê. Letras, números ou _.'}
        suffix={
          valid && (
            <span className="mr-3.5 grid size-6 place-items-center text-xl" aria-hidden="true">
              {!checked ? <Spinner className="text-ink-soft" /> : checked.free && <CheckCircleIcon weight="fill" className="text-felt-500" />}
            </span>
          )
        }
      />
      <PasswordField
        surface="carta"
        label="Senha"
        name="new-password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => {
          setPassword(event.target.value)
          setErrors((current) => ({ ...current, password: undefined, form: undefined }))
        }}
        error={errors.password}
        hint={`Pelo menos ${PASSWORD_MIN} caracteres. Guarde bem: não pedimos e-mail, então não há como recuperar.`}
      />
      {errors.form && (
        <p role="alert" className="rounded-xl bg-copas/12 px-4 py-3 text-[0.95rem] font-semibold text-copas-dark">
          {errors.form}
        </p>
      )}
      <Button type="submit" look="truco" size="lg" loading={sending} className="mt-1.5 w-full">
        Criar conta
      </Button>
    </form>
  )
}
