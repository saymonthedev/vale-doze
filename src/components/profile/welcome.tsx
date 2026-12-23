'use client'

import { ArrowLeftIcon, ShuffleAngularIcon } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useState, type SubmitEvent } from 'react'
import { AvatarBuilder } from '@/components/avatar/avatar-builder'
import { TruqueiroCard } from '@/components/avatar/truqueiro-card'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { randomAvatar, resolveAvatar } from '@/lib/avatar/options'
import { errorHint, errorMessage } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import type { Viewer } from '@/lib/types'
import { IdentityFields, checkIdentity, type IdentityErrors } from './identity-fields'

/** Depois do cadastro: primeiro o retrato, depois o nome. A carta se forma ao vivo. */
export function Welcome({ viewer, next }: { viewer: Viewer; next: string }) {
  const router = useRouter()
  const [step, setStep] = useState<'retrato' | 'nome'>('retrato')
  const [avatar, setAvatar] = useState(() => resolveAvatar(viewer.avatar, viewer.id))
  const [identity, setIdentity] = useState({ name: viewer.display_name, tag: viewer.tag })
  const [errors, setErrors] = useState<IdentityErrors>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [deal, setDeal] = useState(0)

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const problems = checkIdentity(identity)
    setErrors(problems)
    setFailure(null)
    if (problems.name || problems.tag) return
    setSaving(true)
    const { error } = await createClient().rpc('update_profile', {
      p_display_name: identity.name.trim(),
      p_tag: identity.tag,
      p_avatar: avatar,
    })
    if (error) {
      setSaving(false)
      const hint = errorHint(error)
      if (hint === 'tag_taken' || hint === 'invalid_tag') setErrors({ tag: errorMessage(error) })
      else if (hint === 'invalid_name') setErrors({ name: errorMessage(error) })
      else setFailure(errorMessage(error))
      return
    }
    router.replace(next)
    router.refresh()
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl grid-cols-1 content-start gap-x-14 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] lg:grid-cols-[19rem_1fr] lg:items-start lg:pt-14">
      <header className="min-w-0 lg:col-start-2">
        <h1 className="type-display text-[2.4rem] lg:text-[3.2rem]">{step === 'retrato' ? 'Monte seu truqueiro' : 'E como te chamam?'}</h1>
        <p className="mt-1.5 text-fog">{step === 'retrato' ? 'É essa cara que todo mundo vai ver quando você pedir truco.' : 'Esse é o nome que vai para o ranking.'}</p>
      </header>

      <div className="mx-auto mt-5 w-[min(44vw,12.5rem)] lg:sticky lg:top-14 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:w-full">
        <div key={deal} className="animate-chegar">
          <TruqueiroCard avatar={avatar} name={identity.name} tag={identity.tag} />
        </div>
      </div>

      {step === 'retrato' ? (
        <div className="mt-5 min-w-0 lg:col-start-2">
          <AvatarBuilder avatar={avatar} onChange={setAvatar} />
          <div className="sticky bottom-0 -mx-5 mt-6 flex gap-3 bg-linear-to-t from-felt-900 from-65% to-felt-900/0 px-5 pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <Button
              look="pano"
              size="lg"
              icon={<ShuffleAngularIcon weight="bold" className="text-xl" />}
              onClick={() => {
                setAvatar(randomAvatar())
                setDeal((current) => current + 1)
              }}
            >
              Sortear
            </Button>
            <Button size="lg" className="flex-1" onClick={() => setStep('nome')}>
              Ficou bom
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={save} noValidate className="mx-auto mt-7 w-full max-w-md lg:col-start-2 lg:mx-0">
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
          <div className="mt-6 flex gap-3 pb-8">
            <Button look="pano" size="lg" onClick={() => setStep('retrato')} icon={<ArrowLeftIcon weight="bold" />}>
              Voltar
            </Button>
            <Button type="submit" size="lg" className="flex-1" loading={saving}>
              Pronto, vamos jogar
            </Button>
          </div>
        </form>
      )}
    </main>
  )
}
