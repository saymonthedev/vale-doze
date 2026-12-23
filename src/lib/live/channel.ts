'use client'

import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

type Options = {
  topic: string
  /** Quando informado, a pessoa aparece como presente no canal. */
  presenceKey?: string
  events: Record<string, (payload: never) => void>
  onPresence?: (keys: string[]) => void
  /** Chamado a cada conexão, inclusive nas reconexões. */
  onConnect?: () => void
  onDisconnect?: () => void
}

/** Abre um canal privado e devolve a função que fecha. O banco decide quem pode entrar. */
export function openChannel({ topic, presenceKey, events, onPresence, onConnect, onDisconnect }: Options) {
  const supabase = createClient()
  let channel: RealtimeChannel | null = null
  let closed = false

  void (async () => {
    await supabase.realtime.setAuth()
    if (closed) return
    channel = supabase.channel(topic, {
      config: { private: true, broadcast: { self: false }, ...(presenceKey ? { presence: { key: presenceKey } } : {}) },
    })
    for (const [event, handler] of Object.entries(events)) {
      channel.on('broadcast', { event }, ({ payload }) => handler(payload as never))
    }
    if (presenceKey && onPresence) {
      const current = channel
      current.on('presence', { event: 'sync' }, () => onPresence(Object.keys(current.presenceState())))
    }
    channel.subscribe((status) => {
      if (closed) return
      if (status === 'SUBSCRIBED') {
        if (presenceKey) void channel?.track({ at: new Date().toISOString() })
        onConnect?.()
      } else {
        onDisconnect?.()
      }
    })
  })()

  return () => {
    closed = true
    if (channel) void supabase.removeChannel(channel)
  }
}
