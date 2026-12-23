'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Sheet, useFreshStart } from '@/components/ui/sheet'
import { errorMessage } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

/** Quem lidera confirma e as partidas somem, junto com tudo o que elas somaram no ranking. */
export function EraseSheet({
  open,
  onOpenChange,
  groupId,
  ids,
  cancelled = false,
  onErased,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  groupId: string
  ids: string[]
  /** Partida cancelada: já estava fora do ranking. */
  cancelled?: boolean
  onErased: () => void
}) {
  const [busy, setBusy] = useState(false)
  // Depois de apagar, a lista de fora esvazia enquanto a folha ainda está fechando.
  const [count, setCount] = useState(ids.length)
  useFreshStart(open, () => {
    setBusy(false)
    setCount(ids.length)
  })
  const one = count === 1

  async function erase() {
    setBusy(true)
    const { error } = await createClient().rpc('erase_matches', { p_group_id: groupId, p_match_ids: ids })
    if (error) {
      setBusy(false)
      toast.error(errorMessage(error))
      return
    }
    onOpenChange(false)
    toast.success(one ? 'Partida apagada.' : `${count} partidas apagadas.`, { description: cancelled ? undefined : 'O ranking já mudou.' })
    onErased()
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={one ? 'Apagar esta partida?' : `Apagar ${count} partidas?`}
      description={
        cancelled
          ? 'Ela já não contava para o ranking. Agora some de vez, para todo mundo. Não dá para recuperar.'
          : `${one ? 'Ela some' : 'Elas somem'} para todo mundo, e o ranking, os perfis e as cartinhas ficam como se ${one ? 'ela nunca tivesse existido' : 'elas nunca tivessem existido'}. Não dá para recuperar.`
      }
      footer={
        <>
          <Button look="pano" size="lg" onClick={() => onOpenChange(false)}>
            Manter
          </Button>
          <Button look="truco" size="lg" loading={busy} onClick={erase}>
            Apagar
          </Button>
        </>
      }
    />
  )
}
