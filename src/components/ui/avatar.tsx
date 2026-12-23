import { useId } from 'react'
import { Truqueiro } from '@/components/avatar/truqueiro'
import { resolveAvatar } from '@/lib/avatar/options'
import { cn } from '@/lib/cn'
import type { Player } from '@/lib/types'

export function PlayerAvatar({
  player,
  className,
  online,
  ring = false,
}: {
  player: Pick<Player, 'id' | 'avatar'>
  className?: string
  /** Indefinido: não mostra a luz. */
  online?: boolean
  ring?: boolean
}) {
  const id = useId()
  return (
    <span className={cn('relative inline-block size-10 shrink-0', className)}>
      <span className={cn('block size-full overflow-hidden rounded-full bg-felt-500', ring && 'ring-2 ring-ivory')}>
        <Truqueiro avatar={resolveAvatar(player.avatar, player.id)} id={id} className="size-full" />
      </span>
      {online !== undefined && (
        <span
          className={cn(
            'absolute right-[2%] bottom-[2%] size-[27%] max-h-4 min-h-2.5 max-w-4 min-w-2.5 rounded-full ring-2 ring-felt-900 transition-colors duration-500',
            online ? 'bg-online' : 'bg-[#51675c]',
          )}
          aria-hidden="true"
        />
      )}
    </span>
  )
}

/** Pilha de rostos, para listas compactas. */
export function AvatarStack({
  players,
  max = 5,
  className,
  size = 'size-8',
}: {
  players: Pick<Player, 'id' | 'avatar' | 'display_name'>[]
  max?: number
  className?: string
  size?: string
}) {
  const shown = players.slice(0, max)
  const rest = players.length - shown.length
  return (
    <span className={cn('flex items-center', className)}>
      {shown.map((player, index) => (
        <span key={player.id} className={cn('rounded-full ring-2 ring-felt-900', index > 0 && '-ml-2')}>
          <PlayerAvatar player={player} className={cn('block', size)} />
        </span>
      ))}
      {rest > 0 && <span className="ml-1.5 text-sm text-fog tabular">+{rest}</span>}
    </span>
  )
}

const GROUP_TONES = [
  ['#2a7359', '#8fd0b3'],
  ['#a4251b', '#ffb3a6'],
  ['#1f4c82', '#a9cdf5'],
  ['#8a6a0c', '#ffe08a'],
  ['#583477', '#d8b8f0'],
  ['#8f4513', '#ffc79a'],
]

export function publicPhotoUrl(path: string | null) {
  return path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${path}` : null
}

export function GroupAvatar({
  group,
  className,
  src,
}: {
  group: { id: string; name: string; avatar_path: string | null }
  className?: string
  /** Prévia de uma foto que ainda não foi enviada. */
  src?: string | null
}) {
  const photo = src ?? publicPhotoUrl(group.avatar_path)
  const [base, text] = GROUP_TONES[[...group.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % GROUP_TONES.length]
  const initials = group.name
    .split(/\s+/)
    .filter((word) => word.length > 2 || /\d/.test(word))
    .slice(0, 2)
    .map((word) => [...word][0])
    .join('')
  return (
    <span
      className={cn('relative inline-grid size-12 shrink-0 place-items-center overflow-hidden rounded-[28%]', className)}
      style={{ background: base, color: text, containerType: 'size' }}
      aria-hidden="true"
    >
      {photo ? (
        // Foto pequena, já reduzida no envio e servida pela CDN do Storage.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <span className="type-display text-[52cqw] uppercase">{initials || [...group.name][0]}</span>
      )}
    </span>
  )
}
