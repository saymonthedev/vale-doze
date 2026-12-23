import { useId, type CSSProperties } from 'react'
import { Truqueiro } from '@/components/avatar/truqueiro'
import { Chip } from '@/components/brand/chip'
import { SuitIcon } from '@/components/brand/suit'
import { GroupAvatar } from '@/components/ui/avatar'
import { resolveAvatar, type Suit } from '@/lib/avatar/options'
import { cn } from '@/lib/cn'
import type { PlayerCard, Tier } from '@/lib/stats/card'
import type { GroupSummary, Player } from '@/lib/types'

// Escudo com cabeça de carta: o topo sobe no meio, a base fecha em ponta.
const SHAPE =
  'M10 44Q10 29 25 28L104 22Q128 20 150 7Q172 20 196 22L275 28Q290 29 290 44V350Q290 364 277 369L164 418Q150 424 136 418L23 369Q10 364 10 350Z'
const INSET =
  'M19 46Q19 38 27 37L106 31Q129 29 150 18Q171 29 194 31L273 37Q281 38 281 46V347Q281 357 272 361L161 409Q150 413 139 409L28 361Q19 357 19 347Z'

type Finish = { light: string; base: string; dark: string; ink: string; soft: string; line: string; suit: Suit | null }

// Os metais seguem a força das manilhas: ouros, espadas, copas e, no topo, o zap de paus.
const FINISHES: Record<Tier, Finish> = {
  cafe: { light: '#f0e0c8', base: '#dcc19c', dark: '#bd9a6e', ink: '#3b2616', soft: '#6b4d33', line: '#8d6a45', suit: null },
  picafumo: { light: '#e9b48b', base: '#c7855a', dark: '#93583a', ink: '#2d1509', soft: '#5b301a', line: '#6f3e22', suit: 'ouros' },
  espadilha: { light: '#eef2f2', base: '#c3cccd', dark: '#8f9c9f', ink: '#18211f', soft: '#46545a', line: '#66757a', suit: 'espadas' },
  copas: { light: '#ffeaa6', base: '#edc654', dark: '#bd8d1f', ink: '#2e2105', soft: '#654a0c', line: '#8a6812', suit: 'copas' },
  zap: { light: '#2b3a33', base: '#141c19', dark: '#070b0a', ink: '#ffdf7e', soft: '#c9ad5c', line: '#f4c531', suit: 'paus' },
}

export function Cartinha({
  player,
  card,
  group,
  className,
}: {
  player: Player
  /** Nulo: ainda sem partida encerrada. */
  card: PlayerCard | null
  group?: GroupSummary | null
  className?: string
}) {
  const id = useId()
  const tier = card?.tier ?? 'cafe'
  const finish = FINISHES[tier]
  const avatar = resolveAvatar(player.avatar, player.id)
  const front = card?.front ?? ['ATA', 'DEF', 'FRI', 'ROD', 'PAR', 'EMB'].map((short) => ({ short, value: null }))
  const suit = finish.suit ?? (avatar.naipe as Suit)
  // Nome comprido diminui para caber inteiro.
  const nameSize = Math.min(11.6, 174 / [...player.display_name].length)

  return (
    <div
      className={cn('relative aspect-[300/430] w-full [container-type:inline-size] [filter:drop-shadow(0_18px_22px_rgb(0_0_0/.55))]', className)}
      style={{ color: finish.ink } as CSSProperties}
    >
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <clipPath id={`${id}-c`} clipPathUnits="objectBoundingBox">
          <path d={SHAPE} transform={`scale(${1 / 300} ${1 / 430})`} />
        </clipPath>
      </svg>

      <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `url(#${id}-c)`, background: finish.base }}>
        <Rays finish={finish} />
        <SuitIcon suit={suit} className="absolute top-[7%] right-[4%] w-[66%] opacity-[.16]" />
        {/* Luz que acompanha o ponteiro. Sem ponteiro, fica parada no canto. */}
        <span
          className="absolute inset-0"
          style={{ background: 'radial-gradient(60% 42% at var(--luz-x, 24%) var(--luz-y, 10%), rgb(255 255 255 / .42), rgb(255 255 255 / 0) 100%)' }}
        />
        <Truqueiro avatar={avatar} id={`${id}-a`} background={false} className="absolute top-[6.8%] right-[4.5%] w-[66%] max-w-none" />
        <span className="absolute inset-x-0 top-[52.4%] bottom-0" style={{ background: finish.base }} />
        <span className="absolute inset-x-0 top-[52.4%] bottom-0" style={{ background: `linear-gradient(to bottom, ${finish.light}66, ${finish.dark}66)` }} />
        {tier === 'zap' && (
          <span className="absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 animate-varrer bg-linear-to-r from-transparent via-[#ffe9a3]/35 to-transparent" />
        )}
      </div>

      <svg viewBox="0 0 300 430" className="absolute inset-0 size-full" fill="none" aria-hidden="true">
        <path d={SHAPE} stroke={finish.dark} strokeWidth="3" />
        <path d={INSET} stroke={finish.line} strokeWidth="1.6" opacity={tier === 'zap' ? 0.9 : 0.55} />
        <path d="M20 225.5H280" stroke={finish.line} strokeWidth="1.6" opacity=".7" />
        <path d="M60 268H240M150 278V364" stroke={finish.line} strokeWidth="1.4" opacity=".55" />
      </svg>

      <div className="absolute top-[12.6%] left-[9.5%] flex w-[21%] flex-col items-center">
        <span className="type-display text-[24cqw] leading-[.76] tabular">{card?.overall ?? '?'}</span>
        <SuitIcon suit={suit} className={cn('mt-[4.5cqw] size-[9.5cqw]', (suit === 'copas' || suit === 'ouros') && tier !== 'picafumo' && 'text-copas')} />
        {group && (
          <>
            <span className="mt-[3.4cqw] mb-[3cqw] h-px w-[13cqw] opacity-50" style={{ background: finish.ink }} />
            <GroupAvatar group={group} className="size-[12cqw]" />
          </>
        )}
      </div>

      <p className="absolute inset-x-[8%] top-[52.8%] grid h-[9.2%] place-items-center">
        <span className="max-w-full truncate type-display leading-[1.15] uppercase" style={{ fontSize: `${nameSize}cqw` }}>
          {player.display_name}
        </span>
      </p>

      <dl className="absolute inset-x-[13%] top-[64.4%] grid grid-flow-col grid-cols-2 grid-rows-3 gap-x-[8%] gap-y-[1.1cqw]">
        {front.map((attribute) => (
          <div key={attribute.short} className="flex items-baseline justify-center gap-[2.2cqw]">
            <dd className="w-[11cqw] text-right type-display text-[9.3cqw] leading-none tabular">{attribute.value ?? '–'}</dd>
            <dt className="w-[14cqw] text-[6.6cqw] leading-none font-medium tracking-[.02em]" style={{ color: finish.soft, fontStretch: '80%' }}>
              {'label' in attribute ? <abbr title={attribute.label} className="no-underline">{attribute.short}</abbr> : attribute.short}
            </dt>
          </div>
        ))}
      </dl>

      <p className="absolute inset-x-[24%] top-[87%] truncate text-center type-label text-[4.9cqw] leading-tight" style={{ color: finish.soft }}>
        {card?.style ?? 'Estreante'}
      </p>
    </div>
  )
}

/** Raios saindo de trás da cabeça, em dois tons do próprio metal. */
function Rays({ finish }: { finish: Finish }) {
  const center = { x: 178, y: 128 }
  const count = 26
  return (
    <svg viewBox="0 0 300 430" className="absolute inset-0 size-full" aria-hidden="true">
      <rect width="300" height="430" fill={finish.base} />
      {Array.from({ length: count }, (_, index) => {
        const start = (index / count) * Math.PI * 2
        const end = ((index + 0.5) / count) * Math.PI * 2
        const at = (angle: number) => `${(center.x + Math.cos(angle) * 460).toFixed(1)} ${(center.y + Math.sin(angle) * 460).toFixed(1)}`
        return <path key={index} d={`M${center.x} ${center.y}L${at(start)}L${at(end)}Z`} fill={finish.light} opacity={index % 2 ? 0.34 : 0.2} />
      })}
      <path d="M0 0H300V34L0 150Z" fill={finish.light} opacity=".3" />
      <path d="M300 430V250L120 430Z" fill={finish.dark} opacity=".34" />
    </svg>
  )
}

/** O verso, que aparece antes de a carta virar. */
export function CartinhaBack({ className }: { className?: string }) {
  const id = useId()
  return (
    <div className={cn('relative grid aspect-[300/430] w-full place-items-center [container-type:inline-size] [filter:drop-shadow(0_18px_22px_rgb(0_0_0/.55))]', className)} aria-hidden="true">
      <svg viewBox="0 0 300 430" className="absolute inset-0 size-full">
        <pattern id={`${id}-p`} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="22" height="22" fill="#b52a1f" />
          <path d="M0 0H22M0 0V22" stroke="#e8dfcb" strokeWidth="1.6" opacity=".55" />
          <rect x="8" y="8" width="6" height="6" fill="#e8dfcb" opacity=".5" />
        </pattern>
        <path d={SHAPE} fill="#fbf7ec" />
        <path d={INSET} fill={`url(#${id}-p)`} />
      </svg>
      <Chip tone="marfim" className="w-[40cqw]">
        12
      </Chip>
    </div>
  )
}
