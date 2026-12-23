'use client'

import { ShuffleAngularIcon } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { AvatarBuilder } from '@/components/avatar/avatar-builder'
import { Truqueiro } from '@/components/avatar/truqueiro'
import { TruqueiroCard } from '@/components/avatar/truqueiro-card'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { Sheet, useFreshStart } from '@/components/ui/sheet'
import { randomAvatar, resolveAvatar } from '@/lib/avatar/options'
import { errorMessage } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import type { Viewer } from '@/lib/types'

/** O truqueiro da pessoa e a oficina para mudar a cara dele. */
export function AvatarSection({ viewer }: { viewer: Viewer }) {
  const router = useRouter()
  const saved = resolveAvatar(viewer.avatar, viewer.id)
  const [open, setOpen] = useState(false)
  const [avatar, setAvatar] = useState(saved)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  useFreshStart(open, () => {
    setAvatar(saved)
    setFailure(null)
  })

  async function save() {
    setSaving(true)
    setFailure(null)
    const { error } = await createClient().rpc('update_profile', { p_display_name: viewer.display_name, p_tag: viewer.tag, p_avatar: avatar })
    setSaving(false)
    if (error) {
      setFailure(errorMessage(error))
      return
    }
    setOpen(false)
    toast('Visual novo na mesa.')
    router.refresh()
  }

  return (
    <>
      <div className="flex items-center gap-6">
        <div className="w-32 shrink-0 sm:w-36">
          <TruqueiroCard avatar={saved} name={viewer.display_name} tag={viewer.tag} />
        </div>
        <div className="min-w-0">
          <p className="max-w-[28ch] text-fog">É essa cara que a turma vê no placar, no ranking e na sua carta.</p>
          <Button className="mt-4" onClick={() => setOpen(true)}>
            Mudar o visual
          </Button>
        </div>
      </div>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Seu truqueiro"
        wide
        footer={
          <>
            <Button look="pano" size="lg" icon={<ShuffleAngularIcon weight="bold" className="text-xl" />} onClick={() => setAvatar(randomAvatar())}>
              Sortear
            </Button>
            <Button size="lg" loading={saving} onClick={() => void save()}>
              Salvar visual
            </Button>
          </>
        }
      >
        {/* O retrato fica à vista enquanto se escolhe cada parte. */}
        <div className="sticky -top-3 z-2 -mx-5 -mt-3 flex justify-center bg-felt-800 px-5 pt-3 pb-3">
          <span className="block size-32 overflow-hidden rounded-full bg-felt-500 ring-3 ring-ivory">
            <Truqueiro avatar={avatar} id="previa-conta" className="size-full" />
          </span>
        </div>
        <AvatarBuilder avatar={avatar} onChange={setAvatar} />
        {failure && <Notice className="mt-4">{failure}</Notice>}
      </Sheet>
    </>
  )
}
