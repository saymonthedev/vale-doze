import { describe, expect, it } from 'vitest'
import { NO_FILTERS, periodStart, readFilters, writeFilters } from '@/lib/stats/filters'
import { PLAYER_METRICS, rank, rankPitocos, type PlayerMetricKey } from '@/lib/stats/ranking'
import { spread } from '@/components/charts/scale'
import { assignColors, losingScores, matchesOverTime, winSlices, winsRace } from '@/lib/stats/series'
import type { MatchResult, Player, PlayerStats } from '@/lib/types'

const player = (user_id: string, wins: number, losses: number, over: Partial<PlayerStats> = {}) =>
  ({ user_id, wins, losses, matches: wins + losses, points: wins * 12 + losses * 6, win_rate: Math.round((1000 * wins) / (wins + losses)) / 10, best_win_streak: 0, worst_loss_streak: 0, ...over }) as PlayerStats

const order = (list: PlayerStats[], key: PlayerMetricKey) => rank(list, PLAYER_METRICS.find((metric) => metric.key === key)!)
const ids = (ranked: { stats: PlayerStats }[]) => ranked.map(({ stats }) => stats.user_id)

describe('ranking', () => {
  it('desempata vitórias pelo aproveitamento', () => {
    expect(ids(order([player('ana', 5, 5), player('zé', 5, 1), player('tião', 7, 9)], 'vitorias'))).toEqual(['tião', 'zé', 'ana'])
  })

  it('no lado ruim, o empate põe na frente quem está pior', () => {
    expect(ids(order([player('ana', 9, 4), player('zé', 1, 4)], 'derrotas'))).toEqual(['zé', 'ana'])
  })

  it('divide a posição só quando empata em tudo', () => {
    expect(order([player('a', 3, 3), player('b', 3, 3), player('c', 1, 5)], 'vitorias').map(({ position }) => position)).toEqual([1, 1, 3])
  })

  it('uma vitória em uma partida não lidera o aproveitamento', () => {
    const ranked = order([player('novato', 1, 0), player('zé', 6, 4), player('ana', 3, 2)], 'aproveitamento')
    expect(ids(ranked)).toEqual(['zé', 'ana', 'novato'])
    expect(ranked[2].position).toBeNull()
  })

  it('em grupo novo, o aproveitamento vale desde a primeira partida', () => {
    expect(order([player('a', 0, 1), player('b', 1, 0)], 'aproveitamento').map(({ position }) => position)).toEqual([1, 2])
  })

  it('menos pontos vem do menor para o maior', () => {
    expect(ids(order([player('a', 5, 1), player('b', 1, 1), player('c', 2, 2)], 'menos-pontos'))).toEqual(['b', 'c', 'a'])
  })
})

describe('ranking do mais pitoco', () => {
  it('traz os três piores aproveitamentos, do pior para o menos pior', () => {
    const group = [player('a', 9, 1), player('b', 2, 8), player('c', 4, 6), player('d', 1, 9), player('e', 5, 5)]
    expect(rankPitocos(group).map(({ user_id }) => user_id)).toEqual(['d', 'b', 'c'])
  })

  it('não condena quem jogou uma vez, se há três com mais estrada', () => {
    const group = [player('azarado', 0, 1), player('a', 1, 3), player('b', 2, 3), player('c', 3, 3)]
    expect(rankPitocos(group).map(({ user_id }) => user_id)).toEqual(['a', 'b', 'c'])
  })

  it('com o grupo começando, vale quem já perdeu', () => {
    expect(rankPitocos([player('a', 1, 0), player('b', 1, 0), player('c', 0, 1), player('d', 0, 1)]).map(({ user_id }) => user_id)).toEqual(['c', 'd'])
  })
})

describe('filtros no endereço', () => {
  const id = '3f79d027-d44b-457f-a1af-982e0900e5aa'
  it('vai e volta sem perder nada', () => {
    const filters = { period: '30d', player: id, duo: `${id}:${id}`, last: 20 } as const
    expect(readFilters(Object.fromEntries(new URLSearchParams(writeFilters(filters))))).toEqual(filters)
    expect(writeFilters(NO_FILTERS)).toBe('')
  })

  it('ignora o que não reconhece', () => {
    expect(readFilters({ periodo: 'ontem', jogador: "' or 1=1", dupla: 'x', ultimas: '7' })).toEqual(NO_FILTERS)
  })

  it('conta os dias pelo calendário de São Paulo', () => {
    // 1h da manhã em UTC ainda é o dia anterior em São Paulo.
    const now = Date.parse('2026-12-23T01:00:00Z')
    expect(periodStart('7d', now)).toBe('2026-12-16T00:00:00-03:00')
    expect(periodStart('ano', now)).toBe('2026-01-01T00:00:00-03:00')
    expect(periodStart('tudo', now)).toBeUndefined()
  })
})

describe('séries dos gráficos', () => {
  it('preenche com zero os dias sem partida', () => {
    const { unit, buckets } = matchesOverTime([{ day: '2026-12-10', matches: 2 }, { day: '2026-12-12', matches: 1 }], '2026-12-17')
    expect(unit).toBe('dia')
    expect(buckets.map(({ matches }) => matches)).toEqual([2, 0, 1, 0, 0, 0, 0, 0])
  })

  it('junta por semana e por mês sem perder partida', () => {
    const daily = [{ day: '2026-09-03', matches: 3 }, { day: '2026-10-20', matches: 4 }, { day: '2026-12-01', matches: 5 }]
    const total = (today: string) => {
      const { unit, buckets } = matchesOverTime(daily, today)
      return { unit, matches: buckets.reduce((sum, bucket) => sum + bucket.matches, 0) }
    }
    expect(total('2026-12-10')).toEqual({ unit: 'semana', matches: 12 })
    expect(total('2027-08-10')).toEqual({ unit: 'mês', matches: 12 })
  })

  it('acumula as vitórias e termina no total de cada um', () => {
    const match = (winner: 'A' | 'B', number: number) => ({ winner, number, name: null, a: ['a', 'b'], b: ['c', 'd'], finished_at: `2026-12-0${number}T22:00:00Z` }) as MatchResult
    const race = winsRace([player('a', 4, 1), player('c', 1, 4)], [match('A', 3), match('B', 2), match('A', 1)])
    expect(race.steps.map(({ label }) => label)).toEqual(['Largada', 'Partida 1', 'Partida 2', 'Partida 3'])
    expect(race.runners).toEqual([
      { id: 'a', wins: [2, 3, 3, 4] },
      { id: 'c', wins: [0, 0, 1, 1] },
    ])
  })

  it('conta com quantos pontos ficou quem perdeu', () => {
    const counts = losingScores([{ score_a: 12, score_b: 9 }, { score_a: 9, score_b: 12 }, { score_a: 0, score_b: 12 }])
    expect([counts[0], counts[9], counts[11]]).toEqual([1, 2, 0])
  })

  it('a cor é da pessoa: filtrar não troca a de quem fica', () => {
    const colors = ['1', '2', '3']
    const all = assignColors(['zé', 'ana', 'bia'], ['zé', 'ana', 'bia'], colors)
    // Mudou a ordem e entrou o Tião no lugar da Ana.
    const filtered = assignColors(['bia', 'tião', 'zé'], ['zé', 'ana', 'bia'], colors)
    expect(filtered.get('bia')).toBe(all.get('bia'))
    expect(filtered.get('zé')).toBe(all.get('zé'))
    expect(filtered.get('tião')).toBe(all.get('ana'))
  })

  it('junta na mesma fatia quem não tem cor própria', () => {
    const one = (display_name: string, wins: number, color: string | null) => ({ player: { display_name } as Player, wins, color })
    expect(winSlices([one('Ana', 5, '1'), one('Zé', 3, null), one('Tião', 2, null), one('Bia', 0, null)]).map(({ label, wins }) => [label, wins])).toEqual([['Ana', 5], ['Outros 2', 5]])
    expect(winSlices([one('Ana', 5, '1'), one('Zé', 3, null)]).map(({ label }) => label)).toEqual(['Ana', 'Zé'])
  })

  it('afasta os rótulos o mínimo necessário, dos dois lados', () => {
    expect(spread([50, 50], 20, 0, 200)).toEqual([40, 60])
    expect(spread([10, 100, 150], 20, 0, 200)).toEqual([10, 100, 150])
    // Na beirada, o bloco inteiro volta para dentro.
    expect(spread([198, 199, 0], 20, 0, 200)).toEqual([180, 200, 0])
  })
})
