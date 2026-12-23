import type { CSSProperties, ReactNode, Ref } from 'react'
import { CardBack } from '@/components/brand/playing-card'
import { SuitIcon } from '@/components/brand/suit'
import { PlayerAvatar } from '@/components/ui/avatar'
import { cn } from '@/lib/cn'
import { shortName } from '@/lib/format'
import type { Member } from '@/lib/types'
import { SIDE_SUIT } from './score-card'

export type Seats = (string | null)[]

/** Um sorteio em andamento: primeiro as cartas dizem quem joga com quem, depois as pessoas trocam de lugar. */
export type Draw = { to: Seats; stage: 'cartas' | 'lugares' }

/** Quem fica de frente joga junto. */
export const sideOf = (seat: number) => (seat % 2 === 0 ? 'A' : 'B')

// O sorteio, em milissegundos. Embaralha, dá uma carta para cada pessoa e vira uma por uma.
const TURN_EVERY = 200
const dealtAt = (seat: number) => 430 + seat * 80
const turnedAt = (seat: number) => dealtAt(3) + 340 + seat * TURN_EVERY
export const DRAW_MS = {
  /** A primeira carta começa a virar. */
  turn: turnedAt(0),
  turnEvery: TURN_EVERY,
  /** As quatro já foram vistas, e as pessoas trocam de lugar. */
  revealed: turnedAt(3) + 560,
  seated: 480,
}

// Vista de cima, andando para a direita de quem está sentado: embaixo, direita, em cima, esquerda.
const SPOTS: CSSProperties[] = [
  { left: '50%', top: '100%', translate: '-50% -100%' },
  { left: '100%', top: '50%', translate: '-100% -50%' },
  { left: '50%', top: '0%', translate: '-50% 0%' },
  { left: '0%', top: '50%', translate: '0% -50%' },
]
/** De cada lugar até o monte, no centro da mesa. */
const TO_DECK = [
  ['0cqw', '-35cqw'],
  ['-34cqw', '0cqw'],
  ['0cqw', '35cqw'],
  ['34cqw', '0cqw'],
]
const SPOT = 'absolute flex h-[6.4rem] w-[31%] flex-col items-center justify-between lg:h-[7rem]'

/** A mesa vista de cima, com as quatro cadeiras. No meio vai o que a tela quiser dizer. */
export function MatchTable({
  ref,
  seats,
  byId,
  next,
  dealer,
  draw,
  onSeat,
  children,
}: {
  ref?: Ref<HTMLDivElement>
  seats: Seats
  byId: Map<string, Member>
  /** A cadeira que recebe a próxima pessoa. */
  next: number | null
  /** A cadeira de quem dá as cartas. */
  dealer: number | null
  draw: Draw | null
  onSeat: (seat: number) => void
  children: ReactNode
}) {
  // As pessoas ficam em uma camada só delas, em ordem fixa: quem troca de cadeira desliza até a nova.
  const people = seats
    .map((id, seat) => ({ member: id ? byId.get(id) : undefined, seat }))
    .filter((entry): entry is { member: Member; seat: number } => Boolean(entry.member))
    .sort((a, b) => (a.member.id < b.member.id ? -1 : 1))

  return (
    <div ref={ref} className="@container relative mx-auto aspect-square w-full max-w-[21rem] lg:max-w-none">
      <div className="absolute inset-[14%] rounded-[34%] bg-linear-to-b from-felt-600 to-felt-700 shadow-[0_0_0_10px_#3b2616,0_0_0_12px_#24160b,0_26px_44px_-16px_rgb(0_0_0/.85)]">
        <span className="absolute inset-3 rounded-[31%] shadow-[inset_0_0_0_1px_rgb(251_247_236/.18)]" aria-hidden="true" />
      </div>
      <div className="absolute inset-0 grid place-items-center">{children}</div>

      {seats.map((id, seat) => {
        const member = id ? byId.get(id) : null
        const side = sideOf(seat)
        return (
          <button
            key={seat}
            type="button"
            onClick={() => onSeat(seat)}
            aria-label={member ? `Tirar ${member.display_name}` : `${next === seat ? 'Escolha' : 'Vazio'}: lugar na dupla de ${SIDE_SUIT[side]}`}
            className={cn(SPOT, 'rounded-2xl')}
            style={SPOTS[seat]}
          >
            {!member && (
              <>
                <span
                  className={cn(
                    'grid size-[4.4rem] place-items-center rounded-full border-[3px] border-dashed bg-felt-950/60 transition-colors lg:size-20',
                    next === seat ? 'border-canary text-canary' : side === 'A' ? 'border-copas/60 text-copas/80' : 'border-ivory/35 text-ivory/50',
                  )}
                >
                  <SuitIcon suit={SIDE_SUIT[side]} className={cn('size-7', next === seat && 'animate-pulso')} />
                </span>
                <NameTag className={next === seat ? 'text-canary' : 'text-fog-dim'}>{next === seat ? 'Escolha' : 'Vazio'}</NameTag>
              </>
            )}
          </button>
        )
      })}

      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {people.map(({ member, seat }) => {
          const side = sideOf(seat)
          const role = dealer === null || draw ? null : seat === dealer ? 'Pé' : seat === (dealer + 1) % 4 ? 'Mão' : null
          return (
            <span key={member.id} className={cn(SPOT, 'transition-[left,top,translate] duration-480 ease-carta')} style={SPOTS[seat]}>
              <span className="relative grid animate-ficha">
                <PlayerAvatar
                  player={member}
                  className={cn(
                    'size-[4.4rem] rounded-full ring-4 transition-shadow duration-300 lg:size-20',
                    draw?.stage === 'cartas' ? 'ring-felt-400' : side === 'A' ? 'ring-copas' : 'ring-ivory',
                  )}
                />
                {!draw && <SuitBadge side={side} className="absolute -right-1 -bottom-0.5" />}
                {role && <RoleTag role={role} className="absolute -top-1.5 -left-3" />}
                {draw && <DrawnCard suit={SIDE_SUIT[sideOf(draw.to.indexOf(member.id))]} seat={seat} leaving={draw.stage === 'lugares'} />}
              </span>
              <NameTag>{shortName(member.display_name)}</NameTag>
            </span>
          )
        })}
      </div>
    </div>
  )
}

function NameTag({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('max-w-full shrink-0 truncate rounded-full bg-felt-950/75 px-2.5 py-0.5 text-sm', className)}>{children}</span>
}

/** A carta que a pessoa tirou. Sai do monte virada para baixo e vira quando chega a vez dela. */
function DrawnCard({ suit, seat, leaving }: { suit: (typeof SIDE_SUIT)[keyof typeof SIDE_SUIT]; seat: number; leaving: boolean }) {
  const [x, y] = TO_DECK[seat]
  return (
    <span className={cn('absolute inset-0 grid place-items-center transition-[opacity,scale] duration-300', leaving && 'scale-50 opacity-0')}>
      <span
        className="block h-[4.5rem] w-[3.2rem] animate-dada [perspective:500px] lg:h-[5.1rem] lg:w-[3.6rem]"
        // Quando a pessoa troca de cadeira, a carta já chegou: o caminho não muda mais nada.
        style={{ '--monte-x': x, '--monte-y': y, animationDelay: `${dealtAt(seat)}ms` } as CSSProperties}
      >
        <span className="relative block size-full animate-vira transform-3d" style={{ animationDelay: `${turnedAt(seat)}ms` }}>
          <span className={cn('absolute inset-0 grid place-items-center rounded-[0.5rem] bg-ivory shadow-[0_3px_8px_rgb(0_0_0/.5)] backface-hidden', suit === 'copas' ? 'text-copas' : 'text-ink')}>
            <SuitIcon suit={suit} className="size-9 lg:size-10" />
          </span>
          <CardBack className="absolute inset-0 rotate-y-180 backface-hidden" />
        </span>
      </span>
    </span>
  )
}

/** O monte, no meio da mesa. */
export function Deck({ shuffling }: { shuffling: boolean }) {
  return (
    <span className="relative block h-[4.5rem] w-[3.2rem] lg:h-[5.1rem] lg:w-[3.6rem]" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5].map((card) => (
        <span key={card} className="absolute inset-0" style={{ translate: `${card * 0.8 - 2}px ${2 - card * 1.4}px` }}>
          <CardBack className={cn('size-full', shuffling && (card % 2 ? 'animate-corte-a' : 'animate-corte-b'))} />
        </span>
      ))}
    </span>
  )
}

export function RoleTag({ role, className }: { role: 'Mão' | 'Pé'; className?: string }) {
  return (
    <span
      className={cn(
        'inline-block rounded-md px-1.5 py-0.5 type-label text-[0.8rem] leading-tight',
        role === 'Mão' ? 'bg-canary text-ink' : 'bg-felt-950 text-ivory shadow-[inset_0_0_0_1.5px_rgb(251_247_236/.55)]',
        className,
      )}
    >
      {role}
    </span>
  )
}

export function SuitBadge({ side, className }: { side: 'A' | 'B'; className?: string }) {
  return (
    <span className={cn('grid size-6.5 place-items-center rounded-full ring-2 ring-felt-900', side === 'A' ? 'bg-copas text-ivory' : 'bg-ivory text-ink', className)} aria-hidden="true">
      <SuitIcon suit={SIDE_SUIT[side]} className="size-3.5" />
    </span>
  )
}
