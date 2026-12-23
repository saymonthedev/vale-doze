'use client'

import { CameraIcon } from '@phosphor-icons/react/dist/ssr'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { GroupAvatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { shrinkPhoto } from '@/lib/photo'

export type PhotoChoice = { kind: 'keep' } | { kind: 'remove' } | { kind: 'new'; blob: Blob; url: string }

export function PhotoField({
  group,
  choice,
  onChange,
}: {
  group: { id: string; name: string; avatar_path: string | null }
  choice: PhotoChoice
  onChange: (choice: PhotoChoice) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const url = choice.kind === 'new' ? choice.url : null
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])

  async function pick(file: File | undefined) {
    if (!file) return
    setBusy(true)
    try {
      const blob = await shrinkPhoto(file)
      onChange({ kind: 'new', blob, url: URL.createObjectURL(blob) })
    } catch (error) {
      toast.error((error as Error).message)
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const shown = choice.kind === 'remove' ? { ...group, avatar_path: null } : group
  const hasPhoto = choice.kind === 'new' || (choice.kind === 'keep' && group.avatar_path)
  return (
    <div className="flex items-center gap-4">
      <GroupAvatar group={{ ...shown, name: shown.name.trim() || '?' }} src={url} className="size-20" />
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => void pick(event.target.files?.[0])} />
        <Button look="pano" size="sm" loading={busy} icon={<CameraIcon weight="bold" className="text-lg" />} onClick={() => input.current?.click()}>
          {hasPhoto ? 'Trocar foto' : 'Pôr uma foto'}
        </Button>
        {hasPhoto && (
          <Button look="liso" size="sm" onClick={() => onChange({ kind: 'remove' })}>
            Tirar
          </Button>
        )}
      </div>
    </div>
  )
}
