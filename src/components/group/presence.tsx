'use client'

import { AvatarStack, PlayerAvatar } from '@/components/ui/avatar'
import { cn } from '@/lib/cn'
import { plural } from '@/lib/format'
import { useOnline } from '@/lib/live/store'
import type { Member } from '@/lib/types'

/** Participantes com a luz de online ao vivo. */
export function useMembersOnline(groupId: string, members: Member[]) {
  const live = useOnline(groupId)
  return members.map((member) => ({ ...member, online: live ? live.has(member.id) : member.online }))
}

export function OnlineCount({ groupId, members, className }: { groupId: string; members: Member[]; className?: string }) {
  const count = useMembersOnline(groupId, members).filter((member) => member.online).length
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <span className={cn('size-2 rounded-full', count > 0 ? 'bg-online' : 'bg-[#51675c]')} aria-hidden="true" />
      <span className="tabular">{count} online</span>
    </span>
  )
}

export function OnlineFaces({ groupId, members }: { groupId: string; members: Member[] }) {
  const online = useMembersOnline(groupId, members).filter((member) => member.online)
  return (
    <span className="flex items-center gap-2.5 text-[0.95rem] text-fog">
      {online.length > 0 && <AvatarStack players={online} max={5} size="size-7" />}
      <span>{online.length === 0 ? plural(members.length, 'participante', 'participantes') : online.length === 1 ? '1 online' : `${online.length} online`}</span>
    </span>
  )
}

export function OnlineAvatar({ groupId, member, className }: { groupId: string; member: Member; className?: string }) {
  const [current] = useMembersOnline(groupId, [member])
  return <PlayerAvatar player={member} online={current.online} className={className} />
}
