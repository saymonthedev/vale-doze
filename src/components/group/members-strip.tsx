'use client'

import { CrownSimpleIcon } from '@phosphor-icons/react/dist/ssr'
import { PlayerAvatar } from '@/components/ui/avatar'
import { PlayerButton } from '@/components/player/player-card'
import { shortName } from '@/lib/format'
import type { Member } from '@/lib/types'
import { useMembersOnline } from './presence'

/** Os rostos do grupo, online primeiro. Tocar abre a cartinha. */
export function MembersStrip({ groupId, members, viewerId }: { groupId: string; members: Member[]; viewerId: string }) {
  const people = useMembersOnline(groupId, members).sort((a, b) => Number(b.online) - Number(a.online) || a.display_name.localeCompare(b.display_name, 'pt-BR'))
  return (
    <ul className="grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-6 lg:grid-cols-3">
      {people.map((member) => (
        <li key={member.id}>
          <PlayerButton player={member} groupId={groupId} className="flex w-full flex-col items-center gap-1.5 py-1 text-center transition-transform active:scale-95">
            <PlayerAvatar player={member} online={member.online} className="size-15" />
            <span className="flex w-full items-center justify-center gap-1 text-sm">
              {member.role === 'owner' && <CrownSimpleIcon weight="fill" className="shrink-0 text-canary" aria-label="Líder" />}
              <span className="truncate">{member.id === viewerId ? 'Você' : shortName(member.display_name)}</span>
            </span>
            <span className="sr-only">{member.online ? 'online' : 'offline'}</span>
          </PlayerButton>
        </li>
      ))}
    </ul>
  )
}
