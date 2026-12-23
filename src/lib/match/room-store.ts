import { errorHint, errorMessage, isOffline } from '@/lib/errors'
import { openChannel } from '@/lib/live/channel'
import { createClient } from '@/lib/supabase/client'
import type { Match, MatchEvent, Room, RoomUpdate } from '@/lib/types'
import { actionParams, predict, type Action } from './rules'

export type RoomState = {
  /** O que a tela mostra: o último placar do banco com as jogadas em trânsito por cima. */
  match: Match
  events: MatchEvent[]
  people: Room['people']
  role: Room['my_role']
  /** Quem está com a sala aberta agora. */
  watchers: string[]
  /** Quem marca ainda está no aplicativo. Enquanto estiver, ninguém assume o placar. */
  scorerOnline: boolean
  /** Jogadas marcadas aqui que o banco ainda não confirmou. */
  pending: number
  undoing: boolean
  offline: boolean
  /** Com a sala aberta, a partida foi apagada ou a pessoa saiu do grupo. */
  gone: boolean
}

type Queued = { action: Action; base: number | null; failures: number }

const REQUEST_TIMEOUT_MS = 9_000
const RETRY_MS = [600, 1_200, 2_500, 5_000]
/** O canal pode demorar a engatar na primeira pessoa que entra. Estas buscas cobrem o começo. */
const WARMUP_MS = [2_000, 5_000, 10_000]
const SAFETY_MS = 25_000
/** Quem marca saiu da sala: dá tempo de o banco saber se foi só da sala ou do aplicativo. */
const SCORER_LEFT_MS = 1_500

/**
 * O estado de uma sala. Quem marca vê o placar virar na hora: cada jogada entra numa fila,
 * é aplicada em cima do último estado confirmado e segue para o banco em ordem. O banco
 * continua mandando: se ele recusar, a tela volta para o que ele disser.
 */
export class RoomStore {
  private server: Match
  private readonly log = new Map<number, MatchEvent>()
  private people: Room['people']
  private role: Room['my_role']
  private watchers: string[] = []
  private scorerOnline: boolean
  private queue: Queued[] = []
  private pumping = false
  private offline = false
  private gone = false
  private wake: (() => void) | null = null
  private readonly listeners = new Set<() => void>()
  private state: RoomState

  constructor(
    room: Room,
    private readonly notify: (message: string) => void,
  ) {
    this.server = room.match
    this.people = room.people
    this.role = room.my_role
    this.scorerOnline = room.scorer_online
    room.events.forEach((event) => this.log.set(event.seq, event))
    this.state = this.compute()
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  get = () => this.state

  /** Marca uma jogada. Devolve falso quando as regras não deixam. */
  dispatch(action: Action) {
    if (action.type !== 'undo' && !predict(this.state.match, action)) return false
    const last = this.queue.at(-1)
    if (
      action.type === 'fix_hand' &&
      last?.base === null &&
      last.action.type === 'fix_hand' &&
      last.action.hand === action.hand &&
      last.action.side === action.side &&
      last.action.value < action.value
    ) {
      // Vários toques seguidos viram um pedido só, com o valor final.
      last.action = action
    } else {
      this.queue.push({ action, base: null, failures: 0 })
    }
    this.publish()
    void this.pump()
    return true
  }

  /** Recebe um estado de fora: do canal, da resposta do banco ou da página. */
  absorb({ match, events }: RoomUpdate) {
    if (match.scorer_id !== this.server.scorer_id) this.scorerOnline = true
    if (match.version >= this.server.version) this.server = match
    events.forEach((event) => this.log.set(event.seq, event))
    this.publish()
  }

  async refetch() {
    const { data, error } = await createClient()
      .rpc('get_match', { p_match_id: this.server.id })
      .abortSignal(AbortSignal.timeout(REQUEST_TIMEOUT_MS))
    if (error) {
      this.setOffline(isOffline(error))
      return false
    }
    const room = data as unknown as Room | null
    if (!room) {
      this.gone = true
      this.publish()
      return false
    }
    this.offline = false
    if (room.match.version >= this.server.version) {
      this.people = room.people
      this.role = room.my_role
    }
    this.absorb(room)
    this.scorerOnline = room.scorer_online
    this.publish()
    return true
  }

  /** Mantém a sala em dia enquanto a tela está aberta. Devolve a função que desliga. */
  connect(viewerId: string) {
    let connected = false
    const close = openChannel({
      topic: `match:${this.server.id}`,
      presenceKey: viewerId,
      onPresence: (ids) => {
        const scorer = this.server.scorer_id
        if (ids.includes(scorer)) this.scorerOnline = true
        else if (this.watchers.includes(scorer)) setTimeout(() => void this.refetch(), SCORER_LEFT_MS)
        this.watchers = ids
        this.publish()
      },
      onConnect: () => {
        connected = true
        void this.refetch()
      },
      onDisconnect: () => {
        connected = false
      },
      events: { state: (update: RoomUpdate) => this.absorb(update) },
    })

    const visible = () => document.visibilityState === 'visible'
    const refresh = () => {
      this.wake?.()
      if (visible()) void this.refetch()
    }
    const lost = () => this.setOffline(true)
    const warmups = WARMUP_MS.map((delay) => setTimeout(() => visible() && this.playing && void this.refetch(), delay))
    // Com o canal de pé, é só um cinto de segurança. Sem ele, é o que mantém o placar andando.
    let ticks = 0
    const safety = setInterval(() => {
      ticks++
      if (visible() && (this.playing || !connected) && (!connected || ticks % 5 === 0)) void this.refetch()
    }, SAFETY_MS / 5)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('offline', lost)

    return () => {
      close()
      warmups.forEach(clearTimeout)
      clearInterval(safety)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', lost)
    }
  }

  private get playing() {
    return this.server.status === 'in_progress'
  }

  private async pump() {
    if (this.pumping) return
    this.pumping = true
    while (this.queue.length > 0) {
      const item = this.queue[0]
      // Numa nova tentativa, o canal pode já ter contado que a primeira valeu.
      if (item.base !== null && this.server.version > item.base) {
        this.queue.shift()
        continue
      }
      item.base ??= this.server.version
      const { data, error } = await createClient()
        .rpc('match_action', { p_match_id: this.server.id, p_version: item.base, ...actionParams(item.action) })
        .abortSignal(AbortSignal.timeout(REQUEST_TIMEOUT_MS))

      if (!error) {
        this.queue.shift()
        this.offline = false
        this.absorb(data as unknown as RoomUpdate)
        continue
      }
      if (isOffline(error)) {
        this.setOffline(true)
        await this.pause(RETRY_MS[Math.min(item.failures++, RETRY_MS.length - 1)])
        continue
      }
      const lostAnswer = errorHint(error) === 'version_conflict' && item.failures > 0
      if (lostAnswer && (await this.refetch()) && this.server.version === item.base + 1) {
        // A jogada tinha chegado; foi a resposta que se perdeu no caminho.
        this.queue.shift()
        continue
      }
      // O banco recusou: vale o que está lá, e o que vinha atrás na fila perde o sentido.
      this.queue = []
      this.notify(errorMessage(error))
      await this.refetch()
    }
    this.pumping = false
    this.publish()
  }

  private pause(delay: number) {
    return new Promise<void>((resolve) => {
      const timer = setTimeout(done, delay)
      const wake = () => done()
      this.wake = wake
      function done() {
        clearTimeout(timer)
        resolve()
      }
    })
  }

  private setOffline(offline: boolean) {
    if (this.offline === offline) return
    this.offline = offline
    this.publish()
  }

  private compute(): RoomState {
    let match = this.server
    for (const { action, base } of this.queue) {
      // O canal já trouxe esta: não conta duas vezes.
      if (base !== null && this.server.version > base) continue
      match = predict(match, action) ?? match
    }
    return {
      match,
      events: [...this.log.values()].sort((a, b) => a.seq - b.seq),
      people: this.people,
      role: this.role,
      watchers: this.watchers,
      scorerOnline: this.scorerOnline,
      pending: this.queue.length,
      undoing: this.queue.some(({ action }) => action.type === 'undo'),
      offline: this.offline,
      gone: this.gone,
    }
  }

  private publish() {
    this.state = this.compute()
    this.listeners.forEach((listener) => listener())
  }
}
