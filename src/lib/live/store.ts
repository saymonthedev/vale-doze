'use client'

import { useSyncExternalStore } from 'react'
import type { LiveMatch } from '@/lib/types'

/** O que chega pelo canal do grupo a cada mudança de placar. */
export type MatchPatch = Pick<
  LiveMatch,
  'id' | 'version' | 'status' | 'score_a' | 'score_b' | 'winner' | 'scorer_id' | 'hand_number' | 'hand_stake' | 'hand_kind'
>

// Estado ao vivo fora do React: cada peça da tela assina só o pedaço que mostra.
const online = new Map<string, ReadonlySet<string>>()
const matches = new Map<string, MatchPatch>()
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setOnline(groupId: string, userIds: string[]) {
  const current = online.get(groupId)
  if (current && current.size === userIds.length && userIds.every((id) => current.has(id))) return
  online.set(groupId, new Set(userIds))
  emit()
}

export function forgetGroup(groupId: string) {
  if (online.delete(groupId)) emit()
}

/** Guarda só o que é mais novo do que já se sabe. */
export function patchMatch(patch: MatchPatch) {
  const current = matches.get(patch.id)
  if (current && current.version >= patch.version) return
  matches.set(patch.id, patch)
  emit()
}

export function resetLive() {
  online.clear()
  matches.clear()
  emit()
}

/** Quem está online no grupo. Antes de o canal conectar, vale o que veio do servidor. */
export function useOnline(groupId: string): ReadonlySet<string> | null {
  return useSyncExternalStore(
    subscribe,
    () => online.get(groupId) ?? null,
    () => null,
  )
}

/** A partida com o último placar recebido, se for mais novo que o da página. */
export function useLiveMatch<T extends LiveMatch>(match: T): T {
  const patch = useSyncExternalStore(
    subscribe,
    () => matches.get(match.id) ?? null,
    () => null,
  )
  return patch && patch.version > match.version ? { ...match, ...patch } : match
}
