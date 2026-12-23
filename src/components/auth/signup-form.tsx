'use client'

import { CheckCircleIcon } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type SubmitEvent } from 'react'
import { Button, Spinner } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { LOGIN_PATTERN, PASSWORD_MIN, loginToEmail, normalizeHandle } from '@/lib/auth'
import { createClient } from '@/lib/supabase/client'
import { PasswordField } from './password-field'

type Availability = { login: string; free: boolean } | null

export function SignupForm({ next }: { next: string }) {
  const router = useRouter()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [availability, setAvailability] = useState<Availability>(null)
  const [errors, setErrors] = useState<{ login?: string; password?: string; form?: string }>({})
  const [sending, setSending] = useState(false)

  const valid = LOGIN_PATTERN.test(login)
  const checked = availability?.login === login ? availability : null

  useEffect(() => {
    if (!valid) return
    const timer = setTimeout(async () => {
      const { data, error } = await createClient().rpc('login_available', { p_login: login })
      if (!error) setAvailability({ login, free: Boolean(data) })
    }, 350)
    return () => clearTimeout(timer)
  }, [login, valid])

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const problems: typeof errors = {}
    if (!valid) problems.login = 'Use de 3 a 20 letras, números ou _.'
    else if (checked && !checked.free) problems.login = 'Esse login já está em uso.'
    if (password.length < PASSWORD_MIN) problems.password = `A senha precisa de pelo menos ${PASSWORD_MIN} caracteres.`
    else if (password.toLowerCase() === login) problems.password = 'A senha não pode ser igual ao login.'
    setErrors(problems)
    if (problems.login || problems.password) return

    setSending(true)
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/cadastro`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
        body: JSON.stringify({ login, password }),
      })
      if (!response.ok) {
        const { error } = (await response.json().catch(() => ({}))) as { error?: { code: string; message: string } }
        const message = error?.message ?? 'Não deu para criar a conta agora. Tente de novo.'
        if (error?.code === 'login_taken' || error?.code === 'invalid_login') setErrors({ login: message })
        else if (error?.code === 'weak_password') setErrors({ password: message })
        else setErrors({ form: message })
        setSending(false)
        return
      }
      const { error } = await createClient().auth.signInWithPassword({ email: loginToEmail(login), password })
      if (error) {
        // A conta existe; só a entrada automática falhou.
        router.replace(`/login?next=${encodeURIComponent('/boas-vindas')}`)
        return
      }
      router.replace(`/boas-vindas${next === '/dashboard' ? '' : `?next=${encodeURIComponent(next)}`}`)
      router.refresh()
    } catch {
      setErrors({ form: 'Sem conexão. Confira a internet e tente de novo.' })
      setSending(false)
    }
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
        onChange={(event) => {
          setLogin(normalizeHandle(event.target.value))
          setErrors({})
        }}
        error={errors.login ?? (checked && !checked.free ? 'Esse login já está em uso.' : null)}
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
