'use client'

import { CrownSimpleIcon, TrashIcon } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useState, type SubmitEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { Field } from '@/components/ui/field'
import { Sheet, useFreshStart } from '@/components/ui/sheet'
import { errorMessage } from '@/lib/errors'
import { removeGroupPhoto, uploadGroupPhoto } from '@/lib/photo'
import { createClient } from '@/lib/supabase/client'
import type { Group } from '@/lib/types'
import { ConfirmByName } from './confirm-by-name'
import { DeleteGroup } from './delete-group'
import { HeirPicker, heirsOf } from './heir-picker'
import { PhotoField, type PhotoChoice } from './photo-field'

/** Nome e foto do grupo. */
export function GroupForm({ group }: { group: Group }) {
  const router = useRouter()
  const [name, setName] = useState(group.name)
  const [photo, setPhoto] = useState<PhotoChoice>({ kind: 'keep' })
  const [problem, setProblem] = useState<{ name?: string; form?: string }>({})
  const [saving, setSaving] = useState(false)
  const changed = name.trim() !== group.name || photo.kind !== 'keep'

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (name.trim().length < 2) {
      setProblem({ name: 'Dê um nome com pelo menos 2 letras.' })
      return
    }
    setSaving(true)
    setProblem({})
    const supabase = createClient()
    try {
      const path =
        photo.kind === 'new' ? await uploadGroupPhoto(supabase, group.id, photo.blob) : photo.kind === 'remove' ? '' : (group.avatar_path ?? '')
      const { error } = await supabase.rpc('update_group', { p_group_id: group.id, p_name: name.trim(), p_avatar_path: path })
      if (error) {
        if (photo.kind === 'new') await removeGroupPhoto(supabase, path)
        throw new Error(errorMessage(error))
      }
      // A foto antiga ninguém mais usa.
      if (photo.kind !== 'keep') await removeGroupPhoto(supabase, group.avatar_path)
      toast.success('Pronto, a turma já vê a mudança.')
      router.refresh()
    } catch (error) {
      setProblem({ form: (error as Error).message })
    }
    setSaving(false)
  }

  return (
    <form onSubmit={save} noValidate>
      <PhotoField group={{ ...group, name }} choice={photo} onChange={setPhoto} />
      <Field
        label="Nome do grupo"
        maxLength={40}
        autoComplete="off"
        value={name}
        onChange={(event) => {
          setName(event.target.value)
          setProblem({})
        }}
        error={problem.name}
        className="mt-5"
      />
      {problem.form && <Notice className="mb-4">{problem.form}</Notice>}
      <Button type="submit" size="lg" className="mt-1 w-full sm:w-auto sm:min-w-44" loading={saving} disabled={!changed}>
        Salvar
      </Button>
    </form>
  )
}

/** Passa a liderança e continua no grupo, como admin. */
export function PassLeadership({ group, viewerId }: { group: Group; viewerId: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [heir, setHeir] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useFreshStart(open, () => {
    setHeir(null)
    setBusy(false)
  })
  const heirs = heirsOf(group.members, viewerId)

  async function pass() {
    const next = heirs.find((member) => member.id === heir)
    if (!next) return
    setBusy(true)
    const { error } = await createClient().rpc('set_member_role', { p_group_id: group.id, p_user_id: next.id, p_role: 'owner' })
    if (error) {
      setBusy(false)
      toast.error(errorMessage(error))
      return
    }
    setOpen(false)
    toast.success(`${next.display_name} agora lidera o grupo.`)
    // Esta aba é de quem lidera, e já não é mais esta pessoa.
    router.replace(`/grupos/${group.slug}/membros`)
    router.refresh()
  }

  return (
    <>
      <Button look="pano" icon={<CrownSimpleIcon weight="bold" className="text-lg" />} disabled={heirs.length === 0} onClick={() => setOpen(true)}>
        Passar a liderança
      </Button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Quem vai liderar?"
        description="Essa pessoa passa a editar o grupo no seu lugar. Você continua nele, como admin."
        footer={
          <>
            <Button look="pano" size="lg" onClick={() => setOpen(false)}>
              Voltar
            </Button>
            <Button size="lg" loading={busy} disabled={!heir} onClick={pass}>
              Passar
            </Button>
          </>
        }
      >
        <HeirPicker people={heirs} value={heir} onChange={setHeir} />
      </Sheet>
    </>
  )
}

/** O ranking volta ao zero: somem todas as partidas encerradas. */
export function EraseHistoryButton({ group }: { group: Group }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  async function erase(typed: string) {
    const { error } = await createClient().rpc('erase_history', { p_group_id: group.id, p_name: typed })
    if (error) return error
    setOpen(false)
    router.refresh()
    toast.success('Histórico apagado.', { description: 'O ranking recomeça do zero.' })
  }

  return (
    <>
      <Button look="perigo" icon={<TrashIcon weight="bold" className="text-lg" />} onClick={() => setOpen(true)}>
        Apagar todo o histórico
      </Button>
      <ConfirmByName
        name={group.name}
        open={open}
        onOpenChange={setOpen}
        title="Apagar todo o histórico?"
        description="As partidas encerradas somem para todo mundo, e o ranking, os perfis e as cartinhas ficam como se elas nunca tivessem existido. Não dá para recuperar."
        action="Apagar"
        run={erase}
      />
    </>
  )
}

export function DeleteGroupButton({ group }: { group: Group }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button look="perigo" icon={<TrashIcon weight="bold" className="text-lg" />} onClick={() => setOpen(true)}>
        Excluir grupo
      </Button>
      <DeleteGroup group={group} open={open} onOpenChange={setOpen} />
    </>
  )
}
