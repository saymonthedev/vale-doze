'use client'

import { useRouter } from 'next/navigation'
import { useState, type SubmitEvent } from 'react'
import { toast } from 'sonner'
import { IdentityFields, checkIdentity, type IdentityErrors } from '@/components/profile/identity-fields'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { errorHint, errorMessage } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import type { Viewer } from '@/lib/types'

export function IdentityForm({ viewer }: { viewer: Viewer }) {
  const router = useRouter()
  const [identity, setIdentity] = useState({ name: viewer.display_name, tag: viewer.tag })
  const [errors, setErrors] = useState<IdentityErrors>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const changed = identity.name.trim() !== viewer.display_name || identity.tag !== viewer.tag

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const problems = checkIdentity(identity)
    setErrors(problems)
    setFailure(null)
    if (problems.name || problems.tag) return
    setSaving(true)
    const { error } = await createClient().rpc('update_profile', { p_display_name: identity.name.trim(), p_tag: identity.tag, p_avatar: viewer.avatar as never })
    setSaving(false)
    if (error) {
      const hint = errorHint(error)
      if (hint === 'tag_taken' || hint === 'invalid_tag') setErrors({ tag: errorMessage(error) })
      else if (hint === 'invalid_name') setErrors({ name: errorMessage(error) })
      else setFailure(errorMessage(error))
      return
    }
    toast('Pronto, a turma já vê o nome novo.')
    router.refresh()
  }

  return (
    <form onSubmit={save} noValidate>
      <IdentityFields
        value={identity}
        onChange={(value) => {
          setIdentity(value)
          setErrors({})
        }}
        currentTag={viewer.tag}
        errors={errors}
      />
      {failure && <Notice className="mt-3">{failure}</Notice>}
      <Button type="submit" className="mt-3" loading={saving} disabled={!changed}>
        Salvar nome
      </Button>
    </form>
  )
}
