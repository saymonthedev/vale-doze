'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useEffectEvent, useRef } from 'react'
import { toast } from 'sonner'
import { plural } from '@/lib/format'
import { createClient } from '@/lib/supabase/client'
import { openChannel } from './channel'
import { forgetGroup, patchMatch, resetLive, setOnline, type MatchPatch } from './store'

const HEARTBEAT_MS = 30_000
/** O canal pode demorar a engatar na primeira pessoa que entra. Estas conferências cobrem o começo. */
const WARMUP_MS = [4_000, 10_000]
/** Rede que não deixa abrir o canal: sem ele, os placares vêm destas conferências. */
const POLL_MS = 10_000
/** Avisos que chegam juntos viram uma atualização só. */
const GATHER_MS = 350

type GroupRef = { id: string; slug: string; name: string }
type MatchStarted = { id: string; number: number; name: string | null; by: string; players: string[] }
/** Mudou alguma coisa no grupo: excluído, com partidas apagadas ou, sem nada disso, editado. */
type GroupChanged = { deleted?: boolean; erased?: number; all?: boolean; by?: string; by_name?: string }

/**
 * Mantém a pessoa presente nos grupos dela e as telas em dia. Fica montada enquanto o
 * aplicativo está aberto, em qualquer página.
 */
export function LiveConnection({ viewerId, groups, liveIds }: { viewerId: string; groups: GroupRef[]; liveIds: string[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const pending = useRef<{ due: number; timer: ReturnType<typeof setTimeout> } | null>(null)
  const checking = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stale = useRef(false)

  const refresh = useEffectEvent(({ room = false, now = false } = {}) => {
    // Na sala, o placar tem canal próprio.
    if (!room && pathname.startsWith('/partida/')) return
    // Sem internet, atualizar trocaria a tela pela página de erro do navegador.
    if (document.visibilityState === 'hidden' || !navigator.onLine) {
      stale.current = true
      return
    }
    const delay = now ? 0 : GATHER_MS
    const due = Date.now() + delay
    if (pending.current) {
      if (pending.current.due <= due) return
      clearTimeout(pending.current.timer)
    }
    const timer = setTimeout(() => {
      pending.current = null
      if (navigator.onLine) router.refresh()
      else stale.current = true
    }, delay)
    pending.current = { due, timer }
  })

  /**
   * Confere os placares direto no banco. O que acontece entre a página carregar e o canal
   * conectar não passa pelo canal, e sem isto o ponto só apareceria junto com o seguinte.
   */
  const check = useEffectEvent(() => {
    if (checking.current) clearTimeout(checking.current)
    checking.current = setTimeout(async () => {
      const { data } = await createClient()
        .from('matches')
        .select('id, version, status, score_a, score_b, winner, scorer_id, hand_number, hand_stake, hand_kind')
        .eq('status', 'in_progress')
      if (!data) return
      data.forEach(patchMatch)
      const same = data.length === liveIds.length && data.every((match) => liveIds.includes(match.id))
      if (!same) refresh()
    }, 100)
  })

  const matchChanged = useEffectEvent((patch: MatchPatch) => {
    patchMatch(patch)
    // Terminou: quem está olhando o ranking vê a mudança na hora.
    if (patch.status !== 'in_progress') refresh({ now: true })
  })

  const matchStarted = useEffectEvent((groupName: string, match: MatchStarted) => {
    refresh()
    if (match.by === viewerId || !match.players.includes(viewerId)) return
    if (pathname === `/partida/${match.id}`) return
    toast('Você está em uma partida', {
      id: match.id,
      description: `${match.name ?? `Partida ${match.number}`} · ${groupName}`,
      duration: 12_000,
      action: { label: 'Assistir', onClick: () => router.push(`/partida/${match.id}`) },
    })
  })

  /** Os números mudam na frente da pessoa, então conta por quê. A sala aberta pode ser de uma que sumiu. */
  const matchesErased = useEffectEvent((groupName: string, { erased = 1, all, by, by_name }: GroupChanged) => {
    if (by === viewerId) return refresh({ now: true })
    toast(`${by_name} apagou ${all ? 'o histórico' : plural(erased, 'partida', 'partidas')}`, { description: groupName })
    refresh({ room: true, now: true })
  })

  /** O grupo acabou para esta pessoa: sai das telas dele antes que elas fiquem vazias. */
  const groupGone = useEffectEvent((slug: string, message: string | null) => {
    if (message) toast(message)
    if (pathname === `/grupos/${slug}` || pathname.startsWith(`/grupos/${slug}/`)) router.replace('/grupos')
    refresh()
  })

  const key = groups.map((group) => [group.id, group.slug, group.name].join('|')).join('\n')
  useEffect(() => {
    const connected = new Set<string>()
    const closers = key
      .split('\n')
      .filter(Boolean)
      .map((entry) => {
        const [id, slug, ...rest] = entry.split('|')
        const name = rest.join('|')
        let connections = 0
        const close = openChannel({
          topic: `group:${id}`,
          presenceKey: viewerId,
          onPresence: (keys) => setOnline(id, keys),
          onConnect: () => {
            connected.add(id)
            // Reconectou: pode ter perdido alguma coisa no caminho.
            if (connections++ > 0) refresh()
            else check()
          },
          onDisconnect: () => {
            connected.delete(id)
            forgetGroup(id)
          },
          events: {
            match: (patch: MatchPatch) => matchChanged(patch),
            match_started: (match: MatchStarted) => matchStarted(name, match),
            members: ({ removed }: { removed?: string }) => {
              if (removed === viewerId) groupGone(slug, `Você não faz mais parte de ${name}.`)
              else refresh()
            },
            group: (change: GroupChanged) => {
              if (change.deleted) groupGone(slug, change.by === viewerId ? null : `${name} foi excluído pelo líder.`)
              else if (change.erased) matchesErased(name, change)
              else refresh()
            },
          },
        })
        return () => {
          close()
          forgetGroup(id)
        }
      })
    const warmups = closers.length ? WARMUP_MS.map((delay) => setTimeout(() => check(), delay)) : []
    const poll = setInterval(() => {
      if (connected.size < closers.length && document.visibilityState === 'visible') check()
    }, POLL_MS)
    return () => {
      closers.forEach((close) => close())
      warmups.forEach(clearTimeout)
      clearInterval(poll)
      if (checking.current) clearTimeout(checking.current)
    }
  }, [key, viewerId])

  // Batimento: é por ele que o banco sabe que quem marca continua por perto.
  useEffect(() => {
    const supabase = createClient()
    let token: string | null = null
    const beat = () => {
      if (document.visibilityState === 'visible') void supabase.rpc('heartbeat').then(() => {})
    }
    const timer = setInterval(beat, HEARTBEAT_MS)
    beat()

    void supabase.auth.getSession().then(({ data }) => (token = data.session?.access_token ?? null))
    const { data: auth } = supabase.auth.onAuthStateChange((event, session) => {
      token = session?.access_token ?? null
      if (event === 'SIGNED_OUT') resetLive()
    })

    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      beat()
      if (stale.current) {
        stale.current = false
        refresh()
      }
    }
    // O navegador está fechando a página: avisa sem esperar resposta.
    const onLeave = () => {
      if (!token) return
      void fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/go_offline`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
          Authorization: `Bearer ${token}`,
        },
        body: '{}',
      }).catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    window.addEventListener('pagehide', onLeave)
    return () => {
      clearInterval(timer)
      auth.subscription.unsubscribe()
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
      window.removeEventListener('pagehide', onLeave)
    }
  }, [])

  return null
}
