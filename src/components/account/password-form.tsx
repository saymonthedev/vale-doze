'use client'

import { createClient as createStandaloneClient } from '@supabase/supabase-js'
import { useState, type SubmitEvent } from 'react'
import { toast } from 'sonner'
import { PasswordField } from '@/components/auth/password-field'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { PASSWORD_MIN, loginToEmail } from '@/lib/auth'
import { createClient } from '@/lib/supabase/client'
import { PATIENT } from '@/lib/supabase/patience'

type Errors = { current?: string; next?: string; form?: string }

/** Confere a senha atual em uma sessão à parte, que não toca na que está aberta. */
async function checkPassword(login: string, password: string) {
  const probe = createStandaloneClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    ...PATIENT,
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'conferir-senha' },
  })
  const { error } = await probe.auth.signInWithPassword({ email: loginToEmail(login), password })
  if (!error) await probe.auth.signOut({ scope: 'local' })
  return error
}

export function PasswordForm({ login }: { login: string }) {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)

  function close() {
    setOpen(false)
    setCurrent('')
    setNext('')
    setErrors({})
  }

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const problems: Errors = {}
    if (!current) problems.current = 'Digite a senha que você usa hoje.'
    if (next.length < PASSWORD_MIN) problems.next = `A senha precisa de pelo menos ${PASSWORD_MIN} caracteres.`
    else if (next.toLowerCase() === login) problems.next = 'A senha não pode ser igual ao login.'
    else if (next === current) problems.next = 'Essa já é a sua senha.'
    setErrors(problems)
    if (problems.current || problems.next) return

    setSaving(true)
    try {
      const wrong = await checkPassword(login, current)
      if (wrong) {
        setErrors(
          wrong.code === 'invalid_credentials'
            ? { current: 'A senha atual não confere.' }
            : { form: wrong.status === 429 ? 'Muitas tentativas seguidas. Espere um minuto e tente de novo.' : 'Não deu para conferir a senha agora. Tente de novo.' },
        )
        return
      }
      const { error } = await createClient().auth.updateUser({ password: next, current_password: current })
      if (error) {
        setErrors(error.code === 'weak_password' ? { next: 'Essa senha é fácil demais de adivinhar. Escolha outra.' } : { form: 'Não deu para trocar a senha agora. Tente de novo.' })
        return
      }
      close()
      toast('Senha trocada. Guarde bem a nova.')
    } catch {
      setErrors({ form: 'Sem conexão. Confira a internet e tente de novo.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4 rounded-2xl bg-felt-850 px-5 py-4">
        <p className="min-w-0">
          <span className="block text-[0.95rem] text-fog">Seu login, que só você vê</span>
          <span className="mt-0.5 block truncate type-label text-[1.15rem]">{login}</span>
        </p>
        {!open && (
          <Button look="pano" onClick={() => setOpen(true)}>
            Trocar senha
          </Button>
        )}
      </div>
      {open && (
        <form onSubmit={save} noValidate className="mt-5 flex flex-col gap-2.5">
          <input type="text" name="username" autoComplete="username" value={login} readOnly hidden />
          <PasswordField
            label="Senha atual"
            name="current-password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => {
              setCurrent(event.target.value)
              setErrors({})
            }}
            error={errors.current}
          />
          <PasswordField
            label="Senha nova"
            name="new-password"
            autoComplete="new-password"
            value={next}
            onChange={(event) => {
              setNext(event.target.value)
              setErrors({})
            }}
            error={errors.next}
            hint={`Pelo menos ${PASSWORD_MIN} caracteres. Guarde bem: sem e-mail, não há como recuperar.`}
          />
          {errors.form && <Notice>{errors.form}</Notice>}
          <div className="mt-1 flex gap-3">
            <Button type="submit" loading={saving}>
              Trocar senha
            </Button>
            <Button look="liso" onClick={close}>
              Cancelar
            </Button>
          </div>
        </form>
      )}
    </>
  )
}
