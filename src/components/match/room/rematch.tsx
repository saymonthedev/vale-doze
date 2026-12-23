'use client'

import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import type { Match } from '@/lib/types'

/** As mesmas quatro pessoas, nas mesmas duplas. Quem dá as cartas é a pessoa seguinte, como se o jogo continuasse. */
export function RematchButton({ match, seats }: { match: Match; seats: string[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const token = useRef<string | null>(null)

  async function open() {
    setBusy(true)
    token.current ??= crypto.randomUUID()
    const { data, error } = await createClient().rpc('create_match', {
      p_group_id: match.group_id,
      p_seats: seats,
      p_name: match.name ?? undefined,
      p_dealer: match.hand.dealer,
      p_client_token: token.current,
    })
    if (error) {
      setBusy(false)
      toast.error(errorMessage(error))
      return
    }
    router.replace(`/partida/${(data as { id: string }).id}`)
  }

  return (
    <Button look="canario" size="lg" loading={busy} onClick={open} icon={<ArrowsClockwiseIcon weight="bold" className="text-xl" />}>
      Revanche
    </Button>
  )
}
