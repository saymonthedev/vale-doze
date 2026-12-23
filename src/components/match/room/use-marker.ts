'use client'

import { useEffect, useRef, useState } from 'react'
import { lastHand, otherSide, predict, scoreOf, type Action } from '@/lib/match/rules'
import type { RoomStore } from '@/lib/match/room-store'
import type { Match, Side } from '@/lib/types'

/** Menos que isso entre um toque e outro: é a mesma mão, somada de 1 em 1. */
const SAME_HAND_MS = 2_000
/** Mão que valia mais de 1: um segundo toque colado é dedo, não ponto. */
const DOUBLE_TAP_MS = 1_200
/** Ponto para as duas duplas em tão pouco tempo: uma delas pode ter sido engano. */
const BOTH_SIDES_MS = 4_000
/** Se ninguém respondeu à dúvida, era ponto mesmo. A faixa volta a dizer quem começa. */
const DOUBT_MS = 10_000

type Tap = { side: Side; position: number; oneByOne: boolean; at: number }

function buzz(pattern: number | number[]) {
  // Só depois de um toque: antes disso o navegador ignora e reclama no console.
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern)
}

/**
 * O jeito de marcar. Um toque no placar dá a mão para a dupla, e a próxima já começou. Seis
 * toques seguidos são uma seizada: a mesma mão, valendo mais. O que a pessoa errar, ela
 * conserta com um toque, e o mão e o pé acompanham.
 */
export function useMarker(store: RoomStore, match: Match) {
  const last = useRef<Tap | null>(null)
  /** Posição da mão que talvez tenha ido para a dupla errada. */
  const [doubt, setDoubt] = useState<number | null>(null)
  const [closing, setClosing] = useState<Action | null>(null)

  useEffect(() => {
    if (doubt === null) return
    const timer = setTimeout(() => setDoubt(null), DOUBT_MS)
    return () => clearTimeout(timer)
  }, [doubt])

  /** Marca, a não ser que isso encerre a partida: aí pergunta antes. */
  function play(action: Action) {
    const guess = predict(store.get().match, action)
    if (guess?.status === 'finished') {
      setClosing(action)
      return false
    }
    if (!store.dispatch(action)) return false
    setDoubt(null)
    buzz(action.type === 'call_raise' || action.type === 'counter_raise' ? [40, 50, 110] : 14)
    return true
  }

  function tap(side: Side) {
    const now = Date.now()
    const { match: current } = store.get()
    const hand = lastHand(current.hands)
    // Só vale como sequência se a última mão ainda for a do último toque.
    const before = last.current?.position === hand?.position && last.current?.side === hand?.side ? last.current : null
    const elapsed = before ? now - before.at : Infinity

    if (before && hand && before.side === side) {
      if (before.oneByOne && elapsed < SAME_HAND_MS) {
        if (play({ type: 'fix_hand', hand: hand.position, side, value: hand.points + 1 })) last.current = { ...before, at: now }
        return
      }
      if (!before.oneByOne && elapsed < DOUBLE_TAP_MS) return
    }
    if (!play({ type: 'win_hand', side })) return
    last.current = { side, position: current.hands.length + 1, oneByOne: worth(current, side) === 1, at: now }
    if (before && before.side !== side && elapsed < BOTH_SIDES_MS) setDoubt(before.position)
  }

  /** O ponto foi para a dupla errada. */
  function swap() {
    const hand = lastHand(store.get().match.hands)
    if (!hand?.side) return
    const side = otherSide(hand.side)
    if (play({ type: 'fix_hand', hand: hand.position, side, value: hand.points })) {
      last.current = { side, position: hand.position, oneByOne: hand.points === 1, at: Date.now() }
    }
  }

  return {
    /** Mão que pode ter sido engano, enquanto ela for a penúltima. */
    doubt: doubt !== null && match.hands.length === doubt + 1 ? doubt : null,
    closing,
    tap,
    swap,
    play,
    confirmClosing: () => {
      if (closing) {
        buzz([30, 60, 30, 60, 200])
        store.dispatch(closing)
      }
      setClosing(null)
    },
    cancelClosing: () => setClosing(null),
  }
}

export type Marker = ReturnType<typeof useMarker>

/** Quantos pontos a dupla leva se ganhar a mão em jogo. */
export function worth({ hand }: Match, side: Side) {
  if (hand.kind !== 'eleven') return hand.stake
  // Mão de onze sem decisão e ponto para a outra dupla: correram.
  return hand.eleven_accepted || hand.eleven_side === side ? 3 : 1
}

/** Como fica o placar se esta jogada encerrar a partida. */
export function finalScore(match: Match, action: Action) {
  const guess = predict(match, action)
  if (guess?.status !== 'finished' || !guess.winner) return null
  return { winner: guess.winner, winners: 12, losers: scoreOf(guess, otherSide(guess.winner)) }
}
