'use client'

import { useRouter } from 'next/navigation'
import { useLayoutEffect, useRef, useState, type SubmitEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { errorMessage } from '@/lib/errors'
import { uploadGroupPhoto } from '@/lib/photo'
import { createClient } from '@/lib/supabase/client'
import { PhotoField, type PhotoChoice } from './photo-field'

export function NewGroup() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [photo, setPhoto] = useState<PhotoChoice>({ kind: 'keep' })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const done = useRef(false)

  // A tela continua montada depois de sair: quem voltar encontra o formulário limpo.
  useLayoutEffect(
    () => () => {
      if (!done.current) return
      done.current = false
      setName('')
      setPhoto({ kind: 'keep' })
      setSaving(false)
    },
    [],
  )

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const clean = name.trim()
    if (clean.length < 2) {
      setError('Dê um nome com pelo menos 2 letras.')
      return
    }
    setSaving(true)
    const supabase = createClient()
    const { data, error: failure } = await supabase.rpc('create_group', { p_name: clean })
    if (failure) {
      setSaving(false)
      setError(errorMessage(failure))
      return
    }
    const group = data as { id: string; slug: string }
    if (photo.kind === 'new') {
      try {
        const path = await uploadGroupPhoto(supabase, group.id, photo.blob)
        const { error: saved } = await supabase.rpc('update_group', {
          p_group_id: group.id,
          p_name: clean,
          p_avatar_path: path,
          p_members_can_create_matches: true,
        })
        if (saved) throw new Error(errorMessage(saved))
      } catch {
        // O grupo já existe. A foto pode ser posta depois, nos ajustes.
        toast.error('O grupo foi criado, mas a foto não subiu. Tente de novo em Membros.')
      }
    }
    done.current = true
    router.replace(`/grupos/${group.slug}`)
    router.refresh()
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <PhotoField group={{ id: 'novo', name, avatar_path: null }} choice={photo} onChange={setPhoto} />
      <Field
        label="Nome do grupo"
        placeholder="Truco de quinta"
        maxLength={40}
        autoComplete="off"
        value={name}
        onChange={(event) => {
          setName(event.target.value)
          setError(null)
        }}
        error={error}
        hint="Dá para mudar depois."
      />
      <Button type="submit" size="lg" loading={saving}>
        Criar grupo
      </Button>
    </form>
  )
}
