'use client'

import { SignOutIcon } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Sheet, useFreshStart } from '@/components/ui/sheet'
import { errorMessage } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import { isLeader, type Group } from '@/lib/types'
import { DeleteGroup } from './delete-group'
import { HeirPicker, heirsOf } from './heir-picker'

type Panel = 'sair' | 'excluir'

/** Sair do grupo. Quem lidera antes passa a liderança. */
export function LeaveGroup({ group, viewerId }: { group: Group; viewerId: string }) {
  const [panel, setPanel] = useState<Panel | null>(null)
  const show = (name: Panel) => (open: boolean) => setPanel(open ? name : null)
  return (
    <>
      <Button look="pano" icon={<SignOutIcon weight="bold" className="text-lg" />} onClick={() => setPanel('sair')}>
        Sair do grupo
      </Button>
      <LeaveSheet group={group} viewerId={viewerId} open={panel === 'sair'} onOpenChange={show('sair')} onDelete={() => setPanel('excluir')} />
      {isLeader(group.my_role) && <DeleteGroup group={group} open={panel === 'excluir'} onOpenChange={show('excluir')} />}
    </>
  )
}

function LeaveSheet({ group, viewerId, open, onOpenChange, onDelete }: { group: Group; viewerId: string; open: boolean; onOpenChange: (open: boolean) => void; onDelete: () => void }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [heir, setHeir] = useState<string | null>(null)
  useFreshStart(open, () => {
    setBusy(false)
    setHeir(null)
  })
  const leading = isLeader(group.my_role)
  const heirs = heirsOf(group.members, viewerId)

  async function leave() {
    setBusy(true)
    const { error } = await createClient().rpc('leave_group', { p_group_id: group.id, p_new_leader: heir ?? undefined })
    if (error) {
      setBusy(false)
      toast.error(errorMessage(error))
      return
    }
    onOpenChange(false)
    router.replace('/grupos')
    router.refresh()
    toast(`Você saiu de ${group.name}.`)
  }

  if (leading && heirs.length === 0) {
    return (
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title="Só tem você no grupo"
        description="Todo grupo precisa de um líder. Para sair, chame alguém e passe a liderança, ou exclua o grupo."
        footer={
          <>
            <Button look="pano" size="lg" onClick={() => onOpenChange(false)}>
              Ficar
            </Button>
            <Button look="perigo" size="lg" onClick={onDelete}>
              Excluir grupo
            </Button>
          </>
        }
      />
    )
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={leading ? 'Quem fica no seu lugar?' : `Sair de ${group.name}?`}
      description={
        leading
          ? 'Você lidera o grupo. Para sair, escolha quem assume: essa pessoa passa a editar o grupo.'
          : 'Suas partidas continuam no histórico do grupo, e você volta quando quiser pelo convite.'
      }
      footer={
        <>
          <Button look="pano" size="lg" onClick={() => onOpenChange(false)}>
            Ficar
          </Button>
          <Button look="truco" size="lg" loading={busy} disabled={leading && !heir} onClick={leave}>
            {leading ? 'Passar e sair' : 'Sair do grupo'}
          </Button>
        </>
      }
    >
      {leading && <HeirPicker people={heirs} value={heir} onChange={setHeir} />}
    </Sheet>
  )
}
