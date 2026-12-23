import { formatNumber, formatPercent } from '@/lib/format'
import type { DuoStats, PlayerStats } from '@/lib/types'

// Os rankings do grupo. O banco devolve os totais; aqui se decide a ordem.

type Totals = { matches: number; wins: number; losses: number; points: number; win_rate: number }

export type Metric<Key extends string, Stats extends Totals> = {
  key: Key
  /** Como aparece na lista de ordenação. */
  label: string
  /** O que o número é: "18 vitórias". */
  unit: (value: number) => string
  value: (stats: Stats) => number
  format: (value: number) => string
  /** Menor primeiro. */
  ascending?: boolean
  /** Uma partida só não faz ninguém ter 100%: pede um mínimo para entrar. */
  fair?: boolean
  /** Ranking do lado ruim: no empate, quem tem o pior retrospecto fica na frente. */
  shame?: boolean
}

const one = (singular: string, many: string) => (value: number) => (value === 1 ? singular : many)

const wins = { key: 'vitorias', label: 'Mais vitórias', unit: one('vitória', 'vitórias'), value: (s: Totals) => s.wins, format: formatNumber } as const
const losses = { key: 'derrotas', label: 'Mais derrotas', unit: one('derrota', 'derrotas'), value: (s: Totals) => s.losses, format: formatNumber, shame: true } as const
const rate = { key: 'aproveitamento', label: 'Melhor aproveitamento', unit: () => 'de vitórias', value: (s: Totals) => s.win_rate, format: formatPercent, fair: true } as const
const matches = { key: 'partidas', label: 'Mais partidas', unit: one('partida', 'partidas'), value: (s: Totals) => s.matches, format: formatNumber } as const
const points = { key: 'pontos', label: 'Mais pontos', unit: one('ponto', 'pontos'), value: (s: Totals) => s.points, format: formatNumber } as const

export type PlayerMetricKey = 'vitorias' | 'aproveitamento' | 'pontos' | 'partidas' | 'sequencia' | 'derrotas' | 'jejum' | 'menos-pontos'
export type DuoMetricKey = 'vitorias' | 'aproveitamento' | 'pontos' | 'partidas' | 'derrotas'

export const PLAYER_METRICS: Metric<PlayerMetricKey, PlayerStats>[] = [
  wins,
  rate,
  points,
  matches,
  { key: 'sequencia', label: 'Maior sequência de vitórias', unit: one('vitória seguida', 'vitórias seguidas'), value: (s) => s.best_win_streak, format: formatNumber },
  losses,
  { key: 'jejum', label: 'Maior sequência de derrotas', unit: one('derrota seguida', 'derrotas seguidas'), value: (s) => s.worst_loss_streak, format: formatNumber, shame: true },
  { key: 'menos-pontos', label: 'Menos pontos', unit: one('ponto', 'pontos'), value: (s) => s.points, format: formatNumber, ascending: true, shame: true },
]

export const DUO_METRICS: Metric<DuoMetricKey, DuoStats>[] = [wins, rate, points, matches, losses]

const FAIR_MATCHES = 3

/** Mínimo de partidas para disputar aproveitamento. Em grupo novo, vale desde a primeira. */
export function fairMinimum(list: Totals[]) {
  return list.some((stats) => stats.matches >= FAIR_MATCHES) ? FAIR_MATCHES : 1
}

export type Ranked<Stats> = {
  stats: Stats
  /** Nula para quem ainda não tem partidas suficientes. */
  position: number | null
  value: number
}

/** Coloca em ordem. Empate de verdade, em tudo, divide a mesma posição. */
export function rank<Key extends string, Stats extends Totals>(list: Stats[], metric: Metric<Key, Stats>): Ranked<Stats>[] {
  const minimum = metric.fair ? fairMinimum(list) : 0
  const direction = metric.ascending ? 1 : -1
  const luck = metric.shame ? 1 : -1
  const compare = (a: Stats, b: Stats) =>
    direction * (metric.value(a) - metric.value(b)) || luck * (a.win_rate - b.win_rate) || luck * (a.wins - b.wins) || luck * (a.points - b.points)

  const playing = list.filter((stats) => stats.matches >= minimum).sort(compare)
  const waiting = list.filter((stats) => stats.matches < minimum).sort(compare)
  const ranked: Ranked<Stats>[] = []
  playing.forEach((stats, index) => {
    const tied = index > 0 && compare(playing[index - 1], stats) === 0
    ranked.push({ stats, value: metric.value(stats), position: tied ? ranked[index - 1].position : index + 1 })
  })
  return [...ranked, ...waiting.map((stats) => ({ stats, value: metric.value(stats), position: null }))]
}

/**
 * Ranking do Mais Pitoco: os três piores aproveitamentos. Só entra quem já perdeu alguma, e
 * de preferência quem jogou três ou mais, para ninguém virar pitoco por um dia ruim.
 */
export function rankPitocos(list: PlayerStats[]) {
  const losers = list.filter((stats) => stats.losses > 0)
  const minimum = [3, 2, 1].find((matches) => losers.filter((stats) => stats.matches >= matches).length >= 3) ?? 1
  return losers
    .filter((stats) => stats.matches >= minimum)
    .sort((a, b) => a.win_rate - b.win_rate || b.losses - a.losses || a.points / a.matches - b.points / b.matches)
    .slice(0, 3)
}
