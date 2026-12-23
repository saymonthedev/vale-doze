import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type ChipTone = 'marfim' | 'copas' | 'azul' | 'preto' | 'canario' | 'feltro' | 'espadas'

const TONES: Record<ChipTone, { base: string; spot: string; face: string; text: string; ring: string }> = {
  marfim: { base: '#e6dcc6', spot: '#2a7359', face: '#fbf7ec', text: '#16201b', ring: '#cfc2a5' },
  copas: { base: '#d8382b', spot: '#fbf7ec', face: '#c92f23', text: '#fbf7ec', ring: '#a4251b' },
  azul: { base: '#2f6db5', spot: '#fbf7ec', face: '#2862a6', text: '#fbf7ec', ring: '#1f4c82' },
  preto: { base: '#28302c', spot: '#fbf7ec', face: '#1a211e', text: '#fbf7ec', ring: '#0c110f' },
  canario: { base: '#f4c531', spot: '#16201b', face: '#f8d050', text: '#16201b', ring: '#c4950f' },
  feltro: { base: '#205a47', spot: '#8fb8a5', face: '#184537', text: '#fbf7ec', ring: '#12352a' },
  espadas: { base: '#fbf7ec', spot: '#16201b', face: '#fbf7ec', text: '#16201b', ring: '#cfc2a5' },
}

/** A cor da ficha diz quanto a mão vale. */
export const STAKE_TONES: Record<number, ChipTone> = { 1: 'marfim', 3: 'copas', 6: 'azul', 9: 'preto', 12: 'canario' }

/** Ficha com doze marcas na borda: uma para cada ponto da partida. */
export function Chip({
  tone = 'marfim',
  children,
  className,
  notches = 12,
}: {
  tone?: ChipTone
  children?: ReactNode
  className?: string
  notches?: number
}) {
  const color = TONES[tone]
  return (
    <span className={cn('relative inline-grid aspect-square place-items-center', className)} style={{ containerType: 'size', color: color.text }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden="true">
        <circle cx="50" cy="50" r="49" fill={color.base} />
        <circle
          cx="50"
          cy="50"
          r="42.5"
          fill="none"
          stroke={color.spot}
          strokeWidth="13"
          pathLength={notches * 10}
          strokeDasharray="4 6"
          strokeDashoffset="2"
          transform="rotate(-90 50 50)"
        />
        <circle cx="50" cy="50" r="34" fill={color.face} stroke={color.ring} strokeWidth="1.6" />
        <circle cx="50" cy="50" r="49" fill="none" stroke="#000" strokeOpacity=".18" strokeWidth="1.6" />
      </svg>
      <span className="relative type-display text-[46cqw]">{children}</span>
    </span>
  )
}
