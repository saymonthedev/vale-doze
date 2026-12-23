'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { errorMessage } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

export function JoinButton({ code }: { code: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function join() {
    setBusy(true)
    setFailure(null)
    const { data, error } = await createClient().rpc('join_group', { p_code: code })
    if (error) {
      setBusy(false)
      setFailure(errorMessage(error))
      return
    }
    router.replace(`/grupos/${(data as { slug: string }).slug}`)
    router.refresh()
  }

  return (
    <>
      <Button look="truco" size="lg" loading={busy} onClick={join} className="w-full">
        Entrar no grupo
      </Button>
      {failure && <Notice className="mt-3 bg-copas/12 text-copas-dark">{failure}</Notice>}
    </>
  )
}
