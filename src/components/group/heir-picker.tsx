import { CrownSimpleIcon } from '@phosphor-icons/react/dist/ssr'
import { PlayerAvatar } from '@/components/ui/avatar'
import type { Member } from '@/lib/types'

/** Quem pode assumir a liderança: primeiro os admins, que já ajudam a cuidar do grupo. */
export function heirsOf(members: Member[], viewerId: string) {
  return members
    .filter((member) => member.id !== viewerId)
    .sort((a, b) => Number(b.role === 'admin') - Number(a.role === 'admin') || a.display_name.localeCompare(b.display_name, 'pt-BR'))
}

export function HeirPicker({ people, value, onChange }: { people: Member[]; value: string | null; onChange: (id: string) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Quem vai liderar o grupo</legend>
      <div className="grid gap-1.5">
        {people.map((member) => (
          <label
            key={member.id}
            className="relative flex cursor-pointer items-center gap-3.5 rounded-2xl px-3 py-2.5 transition-colors hover:bg-ivory/7 has-checked:bg-felt-600 has-checked:shadow-[inset_0_0_0_2px_var(--color-canary)] has-focus-visible:outline-2 has-focus-visible:outline-canary"
          >
            <input type="radio" name="lider" value={member.id} checked={value === member.id} onChange={() => onChange(member.id)} className="absolute inset-0 cursor-pointer appearance-none opacity-0" />
            <PlayerAvatar player={member} className="size-11" />
            <span className="min-w-0 flex-1">
              <span className="block truncate type-label text-[1.02rem]">{member.display_name}</span>
              <span className="block truncate text-sm text-fog">
                @{member.tag}
                {member.role === 'admin' && ', admin'}
              </span>
            </span>
            {value === member.id ? (
              <CrownSimpleIcon weight="fill" className="text-2xl text-canary" aria-hidden="true" />
            ) : (
              <span className="size-5.5 rounded-full border-2 border-ivory/35" aria-hidden="true" />
            )}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
