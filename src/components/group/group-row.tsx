import { CaretRightIcon } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { GroupAvatar } from '@/components/ui/avatar'
import { plural } from '@/lib/format'
import type { Group } from '@/lib/types'
import { OnlineCount } from './presence'

export function GroupRow({ group, live }: { group: Group; live: number }) {
  return (
    <li>
      <Link href={`/grupos/${group.slug}`} className="flex items-center gap-4 rounded-2xl bg-felt-850 p-3.5 transition-colors hover:bg-felt-800">
        <GroupAvatar group={group} className="size-14" />
        <span className="min-w-0 flex-1">
          <span className="block truncate type-label text-[1.1rem]">{group.name}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[0.95rem] text-fog">
            {plural(group.members.length, 'pessoa', 'pessoas')}
            <OnlineCount groupId={group.id} members={group.members} />
          </span>
        </span>
        {live > 0 ? (
          <span className="flex shrink-0 items-center gap-2 text-sm text-copas-light">
            <span className="size-2 animate-pulso rounded-full bg-copas-light" aria-hidden="true" />
            {live} ao vivo
          </span>
        ) : (
          <CaretRightIcon weight="bold" className="shrink-0 text-lg text-fog-dim" aria-hidden="true" />
        )}
      </Link>
    </li>
  )
}
