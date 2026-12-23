'use client'

import { useRef, type PointerEvent, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { CartinhaBack } from './cartinha'

/** A carta chega virada para baixo, vira e, no computador, inclina com o ponteiro. */
export function CardStage({ children, className, reveal = true }: { children: ReactNode; className?: string; reveal?: boolean }) {
  const card = useRef<HTMLDivElement>(null)

  function tilt(event: PointerEvent<HTMLDivElement>) {
    const element = card.current
    if (!element || event.pointerType !== 'mouse') return
    const box = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    element.style.setProperty('--giro-y', `${(x - 0.5) * 18}deg`)
    element.style.setProperty('--giro-x', `${(0.5 - y) * 14}deg`)
    element.style.setProperty('--luz-x', `${x * 100}%`)
    element.style.setProperty('--luz-y', `${y * 100}%`)
  }

  function rest() {
    for (const name of ['--giro-x', '--giro-y', '--luz-x', '--luz-y']) card.current?.style.removeProperty(name)
  }

  return (
    <div className={cn('relative [perspective:1000px]', className)} onPointerMove={tilt} onPointerLeave={rest}>
      {reveal && <CartinhaBack className="absolute inset-0 animate-verso motion-reduce:hidden" />}
      <div className={cn(reveal && 'animate-frente')}>
        <div
          ref={card}
          className="transition-transform duration-200 ease-out motion-reduce:transform-none!"
          style={{ transform: 'rotateX(var(--giro-x, 0deg)) rotateY(var(--giro-y, 0deg))' }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
