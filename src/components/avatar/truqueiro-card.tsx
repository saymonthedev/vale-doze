import { useId } from 'react'
import { CardIndex } from '@/components/brand/playing-card'
import { SuitIcon } from '@/components/brand/suit'
import { BACKGROUNDS, type Avatar, type Suit } from '@/lib/avatar/options'
import { cn } from '@/lib/cn'
import { Truqueiro } from './truqueiro'

/** A carta do jogador: o retrato no lugar da figura, o naipe escolhido nos cantos. */
export function TruqueiroCard({
  avatar,
  name,
  tag,
  className,
}: {
  avatar: Avatar
  name: string
  tag: string
  className?: string
}) {
  const id = useId()
  const suit = avatar.naipe as Suit
  const initial = [...name.trim()][0]?.toUpperCase() ?? '?'
  return (
    <div className={cn('relative aspect-[5/7] w-full rounded-[7%/5%] bg-ivory p-[5.5%] text-ink shadow-card [container-type:inline-size]', className)}>
      <CardIndex suit={suit} rank={initial} className="absolute top-[4.4%] left-[5.4%] z-1 text-[9cqw]" />
      <CardIndex suit={suit} rank={initial} className="absolute right-[5.4%] bottom-[4.4%] z-1 rotate-180 text-[9cqw]" />
      <div className="mx-auto flex h-full w-[76%] flex-col">
        <div
          className="relative min-h-0 flex-1 overflow-hidden rounded-[6%/5%] shadow-[inset_0_0_0_0.9cqw_var(--color-ink)]"
          style={{ background: BACKGROUNDS[avatar.fundo as keyof typeof BACKGROUNDS] }}
        >
          <SuitIcon suit={suit} className="absolute top-[5%] left-1/2 w-[86%] -translate-x-1/2 text-white/16" />
          <Truqueiro avatar={avatar} id={id} background={false} className="absolute -left-[13%] bottom-0 w-[126%] max-w-none" />
          <span className="absolute inset-0 rounded-[6%/5%] shadow-[inset_0_0_0_0.9cqw_var(--color-ink)]" aria-hidden="true" />
        </div>
        <div className="pt-[4.5%] pb-[1%] text-center">
          <p className="truncate type-display text-[12.5cqw] leading-none">{name.trim() || 'Seu nome'}</p>
          <p className="mt-[1.6cqw] truncate text-[5.4cqw] leading-tight text-ink-soft">@{tag || 'sua_tag'}</p>
        </div>
      </div>
    </div>
  )
}
