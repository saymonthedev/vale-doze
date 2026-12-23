import { dayOf } from '@/lib/format'

// Os filtros moram no endereço da página: dá para voltar, recarregar e mandar para alguém.

export const PERIODS = [
  { value: 'tudo', label: 'Tudo' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: '90d', label: '90 dias' },
  { value: 'ano', label: 'Ano' },
] as const
export type Period = (typeof PERIODS)[number]['value']

export const LAST_OPTIONS = [10, 20, 50, 100] as const

export type StatsFilters = {
  period: Period
  player: string | null
  /** As duas pessoas, na ordem em que o banco guarda: "id:id". */
  duo: string | null
  /** Só as últimas tantas partidas. */
  last: number | null
}

export const NO_FILTERS: StatsFilters = { period: 'tudo', player: null, duo: null, last: null }

const ID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const PLAYER = new RegExp(`^${ID}$`)
const DUO = new RegExp(`^${ID}:${ID}$`)

type Params = Record<string, string | string[] | undefined>

/** O que não faz sentido no endereço é ignorado, em vez de quebrar a página. */
export function readFilters(params: Params): StatsFilters {
  const text = (name: string) => (typeof params[name] === 'string' ? params[name] : '')
  const last = Number(text('ultimas'))
  return {
    period: PERIODS.find(({ value }) => value === text('periodo'))?.value ?? 'tudo',
    player: PLAYER.test(text('jogador')) ? text('jogador') : null,
    duo: DUO.test(text('dupla')) ? text('dupla') : null,
    last: LAST_OPTIONS.find((option) => option === last) ?? null,
  }
}

export function writeFilters({ period, player, duo, last }: StatsFilters) {
  const params = new URLSearchParams()
  if (period !== 'tudo') params.set('periodo', period)
  if (player) params.set('jogador', player)
  if (duo) params.set('dupla', duo)
  if (last) params.set('ultimas', String(last))
  const text = params.toString()
  return text ? `?${text}` : ''
}

export function isFiltered({ period, player, duo, last }: StatsFilters) {
  return period !== 'tudo' || player !== null || duo !== null || last !== null
}

const DAYS: Partial<Record<Period, number>> = { '7d': 7, '30d': 30, '90d': 90 }

/** Começo do período, à meia-noite de São Paulo. Sete dias são hoje e os seis anteriores. */
export function periodStart(period: Period, now: number) {
  if (period === 'tudo') return undefined
  const days = DAYS[period]
  const day = days ? dayOf(now - (days - 1) * 86_400_000) : `${dayOf(now).slice(0, 4)}-01-01`
  return `${day}T00:00:00-03:00`
}
