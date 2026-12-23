import type { Suit } from '@/lib/avatar/options'

const PATHS: Record<Suit, string> = {
  copas:
    'M12 21.4C4.6 15.9 1.7 11.7 1.7 7.8c0-3.2 2.4-5.4 5.2-5.4 2.2 0 4.1 1.3 5.1 3.5 1-2.2 2.9-3.5 5.1-3.5 2.8 0 5.2 2.2 5.2 5.4 0 3.9-2.9 8.1-10.3 13.6Z',
  espadas:
    'M12 1.5c1.6 3.7 9.7 7.5 9.7 12.8 0 2.8-2.1 4.7-4.5 4.7-1.7 0-3.2-.8-4.1-2.3.2 2.7 1.1 4.7 2.8 5.9H8.1c1.7-1.2 2.6-3.2 2.8-5.9-.9 1.5-2.4 2.3-4.1 2.3-2.4 0-4.5-1.9-4.5-4.7C2.3 9 10.4 5.2 12 1.5Z',
  paus: 'M12 1.6a4.8 4.8 0 0 1 4.1 7.3 4.9 4.9 0 1 1-2.95 7.45c.15 2.8 1.05 4.95 2.8 6.25h-7.9c1.75-1.3 2.65-3.45 2.8-6.25A4.9 4.9 0 1 1 7.9 8.9 4.8 4.8 0 0 1 12 1.6Z',
  ouros: 'M12 1.2c2.3 4 5.6 7.8 9.3 10.8-3.7 3-7 6.8-9.3 10.8C9.7 18.8 6.4 15 2.7 12 6.4 9 9.7 5.2 12 1.2Z',
}

const NAMES: Record<Suit, string> = { copas: 'copas', espadas: 'espadas', paus: 'paus', ouros: 'ouros' }

export function SuitIcon({ suit, className, title }: { suit: Suit; className?: string; title?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title ? NAMES[suit] : undefined}>
      <path d={PATHS[suit]} />
    </svg>
  )
}
