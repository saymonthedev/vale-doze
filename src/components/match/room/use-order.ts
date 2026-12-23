'use client'

import { useEffect, useState } from 'react'
import { handsIn, lastHand } from '@/lib/match/rules'
import type { Match } from '@/lib/types'

export type Order = { number: number; dealer: number }

/** O ponto entra primeiro; a troca do mão e do pé vem logo depois, como na mesa. */
const TURN_MS = 650
/** Nenhuma mão vale 2, 4 ou 5: se parou aí, talvez ainda venha toque. */
const COUNTING_MS = 2_000

/** A mão atual e quem dá as cartas, do jeito que a tela mostra: sem pular durante a contagem. */
export function useOrder(match: Match): Order {
  const { number, dealer } = match.hand
  const [shown, setShown] = useState<Order>({ number, dealer })
  const last = lastHand(match.hands)
  const delay = number === shown.number ? 0 : last && handsIn(last.points) > 1 ? COUNTING_MS : TURN_MS

  useEffect(() => {
    if (shown.number === number && shown.dealer === dealer) return
    const timer = setTimeout(() => setShown({ number, dealer }), delay)
    return () => clearTimeout(timer)
  }, [number, dealer, delay, shown])

  return shown
}
