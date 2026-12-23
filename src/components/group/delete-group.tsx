'use client'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { removeGroupPhoto } from '@/lib/photo'
import { createClient } from '@/lib/supabase/client'
import type { Group } from '@/lib/types'
import { ConfirmByName } from './confirm-by-name'

/** Some com o grupo inteiro. */
export function DeleteGroup({ group, open, onOpenChange }: { group: Group; open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()

  async function remove(typed: string) {
    const supabase = createClient()
    const { error } = await supabase.rpc('delete_group', { p_group_id: group.id, p_name: typed })
    if (error) return error
    await removeGroupPhoto(supabase, group.avatar_path)
    onOpenChange(false)
    router.replace('/grupos')
    router.refresh()
    toast(`${group.name} foi excluído.`)
  }

  return (
    <ConfirmByName
      name={group.name}
      open={open}
      onOpenChange={onOpenChange}
      title={`Excluir ${group.name}?`}
      description="Partidas, estatísticas e ranking do grupo somem para todo mundo, na hora. Não dá para recuperar."
      action="Excluir"
      run={remove}
    />
  )
}
