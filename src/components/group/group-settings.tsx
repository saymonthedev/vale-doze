'use client'

import { CrownSimpleIcon, GearSixIcon, SignOutIcon, TrashIcon } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useState, type SubmitEvent } from 'react'
import { toast } from 'sonner'
import { PlayerAvatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { Field, Switch } from '@/components/ui/field'
import { Sheet, useFreshStart } from '@/components/ui/sheet'
import { errorHint, errorMessage } from '@/lib/errors'
import { removeGroupPhoto, uploadGroupPhoto } from '@/lib/photo'
import { createClient } from '@/lib/supabase/client'
import { isLeader, type Group } from '@/lib/types'
import { PhotoField, type PhotoChoice } from './photo-field'

type Panel = 'editar' | 'sair' | 'excluir' | null

/** Configurações do grupo. Só o líder muda e exclui; para sair, ele antes passa a liderança. */
export function GroupSettings({ group, viewerId }: { group: Group; viewerId: string }) {
  const [panel, setPanel] = useState<Panel>(null)
  const show = (name: Panel) => (open: boolean) => setPanel(open ? name : null)
  const leader = group.members.find((member) => member.role === 'owner')
  const mine = isLeader(group.my_role)
  return (
    <div>
      <div className="flex flex-wrap gap-2.5">
        {mine && (
          <Button look="pano" icon={<GearSixIcon weight="bold" className="text-lg" />} onClick={() => setPanel('editar')}>
            Configurações
          </Button>
        )}
        <Button look="liso" icon={<SignOutIcon weight="bold" className="text-lg" />} onClick={() => setPanel('sair')}>
          Sair do grupo
        </Button>
      </div>
      {!mine && leader && <p className="mt-3 text-[0.95rem] text-fog">Só {leader.display_name}, que lidera o grupo, muda as configurações.</p>}
      <EditGroup group={group} open={panel === 'editar'} onOpenChange={show('editar')} onDelete={() => setPanel('excluir')} />
      <LeaveGroup group={group} viewerId={viewerId} open={panel === 'sair'} onOpenChange={show('sair')} onDelete={() => setPanel('excluir')} />
      <DeleteGroup group={group} open={panel === 'excluir'} onOpenChange={show('excluir')} />
    </div>
  )
}

function EditGroup({ group, open, onOpenChange, onDelete }: { group: Group; open: boolean; onOpenChange: (open: boolean) => void; onDelete: () => void }) {
  const router = useRouter()
  const [name, setName] = useState(group.name)
  const [everyone, setEveryone] = useState(group.members_can_create_matches)
  const [photo, setPhoto] = useState<PhotoChoice>({ kind: 'keep' })
  const [problem, setProblem] = useState<{ name?: string; form?: string }>({})
  const [saving, setSaving] = useState(false)
  useFreshStart(open, () => {
    setName(group.name)
    setEveryone(group.members_can_create_matches)
    setPhoto({ kind: 'keep' })
    setProblem({})
    setSaving(false)
  })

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
      const { error } = await supabase.rpc('update_group', {
        p_group_id: group.id,
        p_name: name.trim(),
        p_avatar_path: path,
        p_members_can_create_matches: everyone,
      })
      if (error) {
        if (photo.kind === 'new') await removeGroupPhoto(supabase, path)
        throw new Error(errorMessage(error))
      }
      // A foto antiga ninguém mais usa.
      if (photo.kind !== 'keep') await removeGroupPhoto(supabase, group.avatar_path)
      toast.success('Grupo atualizado.')
      onOpenChange(false)
      router.refresh()
    } catch (error) {
      setProblem({ form: (error as Error).message })
      setSaving(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Configurações do grupo"
      description="Só você, que lidera o grupo, vê esta tela."
      footer={
        <Button type="submit" form="editar-grupo" loading={saving} size="lg">
          Salvar
        </Button>
      }
    >
      <form id="editar-grupo" onSubmit={save} noValidate className="flex flex-col gap-5">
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
        />
        <Switch checked={everyone} onChange={setEveryone} label="Todo mundo pode criar partida" hint="Desligado, só você e os admins criam partidas." />
        {problem.form && <Notice>{problem.form}</Notice>}
      </form>
      <div className="mt-6 border-t border-ivory/10 pt-4">
        <Button look="perigo" className="w-full" icon={<TrashIcon weight="bold" className="text-lg" />} onClick={onDelete}>
          Excluir grupo
        </Button>
      </div>
    </Sheet>
  )
}

function DeleteGroup({ group, open, onOpenChange }: { group: Group; open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<{ name?: string; form?: string }>({})
  useFreshStart(open, () => {
    setTyped('')
    setBusy(false)
    setProblem({})
  })

  async function remove(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setProblem({})
    const supabase = createClient()
    const { error } = await supabase.rpc('delete_group', { p_group_id: group.id, p_name: typed })
    if (error) {
      setBusy(false)
      setProblem({ [errorHint(error) === 'name_mismatch' ? 'name' : 'form']: errorMessage(error) })
      return
    }
    await removeGroupPhoto(supabase, group.avatar_path)
    onOpenChange(false)
    router.replace('/grupos')
    router.refresh()
    toast(`${group.name} foi excluído.`)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Excluir ${group.name}?`}
      description="Partidas, estatísticas e ranking do grupo somem para todo mundo, na hora. Não dá para recuperar."
      footer={
        <>
          <Button look="pano" size="lg" onClick={() => onOpenChange(false)}>
            Manter
          </Button>
          <Button type="submit" form="excluir-grupo" look="truco" size="lg" loading={busy} disabled={!typed.trim()}>
            Excluir
          </Button>
        </>
      }
    >
      <form id="excluir-grupo" onSubmit={remove} noValidate>
        <Field
          label={`Para confirmar, digite ${group.name}`}
          autoComplete="off"
          autoCapitalize="off"
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value)
            setProblem({})
          }}
          error={problem.name}
        />
        {problem.form && <Notice>{problem.form}</Notice>}
      </form>
    </Sheet>
  )
}

function LeaveGroup({ group, viewerId, open, onOpenChange, onDelete }: { group: Group; viewerId: string; open: boolean; onOpenChange: (open: boolean) => void; onDelete: () => void }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [heir, setHeir] = useState<string | null>(null)
  useFreshStart(open, () => {
    setBusy(false)
    setHeir(null)
  })
  const leading = isLeader(group.my_role)
  const others = group.members
    .filter((member) => member.id !== viewerId)
    .sort((a, b) => Number(b.role === 'admin') - Number(a.role === 'admin') || a.display_name.localeCompare(b.display_name, 'pt-BR'))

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

  if (leading && others.length === 0) {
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
          ? 'Você lidera o grupo. Para sair, escolha quem assume: essa pessoa passa a cuidar das configurações.'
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
      {leading && (
        <fieldset>
          <legend className="sr-only">Quem vai liderar o grupo</legend>
          <div className="grid gap-1.5">
            {others.map((member) => (
              <label
                key={member.id}
                className="relative flex cursor-pointer items-center gap-3.5 rounded-2xl px-3 py-2.5 transition-colors hover:bg-ivory/7 has-checked:bg-felt-600 has-checked:shadow-[inset_0_0_0_2px_var(--color-canary)] has-focus-visible:outline-2 has-focus-visible:outline-canary"
              >
                <input type="radio" name="lider" value={member.id} checked={heir === member.id} onChange={() => setHeir(member.id)} className="absolute inset-0 cursor-pointer appearance-none opacity-0" />
                <PlayerAvatar player={member} className="size-11" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate type-label text-[1.02rem]">{member.display_name}</span>
                  <span className="block truncate text-sm text-fog">
                    @{member.tag}
                    {member.role === 'admin' && ', admin'}
                  </span>
                </span>
                {heir === member.id ? (
                  <CrownSimpleIcon weight="fill" className="text-2xl text-canary" aria-hidden="true" />
                ) : (
                  <span className="size-5.5 rounded-full border-2 border-ivory/35" aria-hidden="true" />
                )}
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </Sheet>
  )
}
