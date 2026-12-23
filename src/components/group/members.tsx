'use client'

import { CrownSimpleIcon, DotsThreeIcon, ShieldStarIcon, UserMinusIcon } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { PlayerButton } from '@/components/player/player-card'
import { PlayerAvatar } from '@/components/ui/avatar'
import { Button, IconButton } from '@/components/ui/button'
import { Sheet, useFreshStart } from '@/components/ui/sheet'
import { cn } from '@/lib/cn'
import { errorMessage } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import type { GroupRole, Member } from '@/lib/types'
import { useMembersOnline } from './presence'

const ROLE_LABEL: Record<GroupRole, string | null> = { owner: 'Líder', admin: 'Admin', member: null }

/** O que quem está olhando pode fazer com essa pessoa. As mesmas regras valem no banco. */
function permissions(me: GroupRole, target: Member, viewerId: string) {
  if (target.id === viewerId) return { role: false, remove: false }
  return { role: me === 'owner', remove: me === 'owner' || (me === 'admin' && target.role === 'member') }
}

type Step = 'menu' | 'transfer' | 'remove'

export function MembersList({ groupId, members, viewerId, myRole }: { groupId: string; members: Member[]; viewerId: string; myRole: GroupRole }) {
  const people = useMembersOnline(groupId, members).sort(
    (a, b) => Number(b.online) - Number(a.online) || a.display_name.localeCompare(b.display_name, 'pt-BR'),
  )
  const [target, setTarget] = useState<Member | null>(null)
  const [open, setOpen] = useState(false)

  return (
    <>
      <ul className="divide-y divide-ivory/8">
        {people.map((member) => {
          const can = permissions(myRole, member, viewerId)
          const role = ROLE_LABEL[member.role]
          return (
            <li key={member.id} className="flex items-center gap-2">
              <PlayerButton player={member} groupId={groupId} className="-mx-2 flex min-w-0 flex-1 items-center gap-4 px-2 py-3 transition-colors hover:bg-ivory/5">
                <PlayerAvatar player={member} online={member.online} className="size-12" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="truncate type-label text-[1.05rem]">{member.display_name}</span>
                    {member.id === viewerId && <span className="shrink-0 text-sm text-fog-dim">você</span>}
                  </span>
                  <span className="block truncate text-[0.95rem] text-fog">@{member.tag}</span>
                </span>
                <span className="shrink-0 text-right text-sm leading-snug">
                  {role && <span className="block text-canary">{role}</span>}
                  <span className={cn('block', member.online ? 'text-online' : 'text-fog-dim')}>{member.online ? 'online' : 'offline'}</span>
                </span>
              </PlayerButton>
              {(can.role || can.remove) && (
                <IconButton
                  label={`Opções de ${member.display_name}`}
                  className="-mr-2"
                  onClick={() => {
                    setTarget(member)
                    setOpen(true)
                  }}
                >
                  <DotsThreeIcon weight="bold" />
                </IconButton>
              )}
            </li>
          )
        })}
      </ul>
      <MemberActions groupId={groupId} member={target} can={target ? permissions(myRole, target, viewerId) : { role: false, remove: false }} open={open} onOpenChange={setOpen} />
    </>
  )
}

function MemberActions({
  groupId,
  member,
  can,
  open,
  onOpenChange,
}: {
  groupId: string
  /** Quem foi escolhido por último. A folha fica montada mesmo antes de haver alguém. */
  member: Member | null
  can: { role: boolean; remove: boolean }
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const [step, setStep] = useState<Step>('menu')
  const [busy, setBusy] = useState(false)
  useFreshStart(open, () => setStep('menu'))
  const name = member?.display_name ?? ''

  async function run(action: 'admin' | 'member' | 'owner' | 'remove', done: string) {
    if (!member) return
    setBusy(true)
    const supabase = createClient()
    const { error } =
      action === 'remove'
        ? await supabase.rpc('remove_member', { p_group_id: groupId, p_user_id: member.id })
        : await supabase.rpc('set_member_role', { p_group_id: groupId, p_user_id: member.id, p_role: action })
    setBusy(false)
    if (error) {
      toast.error(errorMessage(error))
      return
    }
    toast.success(done)
    onOpenChange(false)
    router.refresh()
  }

  if (step === 'transfer') {
    return (
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title={`Passar a liderança para ${name}?`}
        description="Você vira admin. Só quem lidera muda as configurações, escolhe os admins e pode excluir o grupo."
        footer={
          <>
            <Button look="pano" onClick={() => setStep('menu')}>
              Voltar
            </Button>
            <Button loading={busy} onClick={() => run('owner', `${name} agora lidera o grupo.`)}>
              Passar a liderança
            </Button>
          </>
        }
      />
    )
  }
  if (step === 'remove') {
    return (
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title={`Tirar ${name} do grupo?`}
        description="As partidas já jogadas continuam no histórico e no ranking. Para voltar, basta usar o convite de novo."
        footer={
          <>
            <Button look="pano" onClick={() => setStep('menu')}>
              Voltar
            </Button>
            <Button look="truco" loading={busy} onClick={() => run('remove', `${name} saiu do grupo.`)}>
              Tirar do grupo
            </Button>
          </>
        }
      />
    )
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={name} description={member && `@${member.tag}`}>
      <div className="flex flex-col gap-1 pb-1">
        {can.role && (
          <>
            {member?.role === 'admin' ? (
              <Action icon={<ShieldStarIcon weight="bold" />} busy={busy} onClick={() => run('member', `${name} não é mais admin.`)}>
                Tirar de admin
              </Action>
            ) : (
              <Action icon={<ShieldStarIcon weight="bold" />} busy={busy} onClick={() => run('admin', `${name} agora é admin.`)} hint="Remove participantes e corrige resultados">
                Tornar admin
              </Action>
            )}
            <Action icon={<CrownSimpleIcon weight="bold" />} busy={busy} onClick={() => setStep('transfer')}>
              Passar a liderança
            </Action>
          </>
        )}
        {can.remove && (
          <Action icon={<UserMinusIcon weight="bold" />} busy={busy} onClick={() => setStep('remove')} danger>
            Tirar do grupo
          </Action>
        )}
      </div>
    </Sheet>
  )
}

function Action({ icon, children, hint, onClick, busy, danger }: { icon: ReactNode; children: ReactNode; hint?: string; onClick: () => void; busy: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className={cn('-mx-2 flex min-h-14 items-center gap-4 rounded-xl px-3 text-left transition-colors hover:bg-ivory/7 disabled:opacity-50', danger && 'text-copas-light')}
    >
      <span className="text-2xl">{icon}</span>
      <span>
        <span className="block type-label text-[1.02rem]">{children}</span>
        {hint && <span className="block text-sm text-fog">{hint}</span>}
      </span>
    </button>
  )
}
