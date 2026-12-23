import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { MoreLink, Section } from '@/components/app/page'
import { ColumnChart } from '@/components/charts/columns'
import { SERIES } from '@/components/charts/palette'
import { WinRates, WinsLosses } from '@/components/charts/player-bars'
import { WinsRace } from '@/components/charts/wins-race'
import { WinsShare } from '@/components/charts/wins-share'
import { ResultList } from '@/components/match/result-row'
import { StatsFilterBar } from '@/components/stats/filter-bar'
import { Highlights, Totals } from '@/components/stats/highlights'
import { Pitocos } from '@/components/stats/pitoco'
import { DuoRanking, PlayerRanking } from '@/components/stats/ranking-table'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, LoadingNote, Skeleton } from '@/components/ui/feedback'
import { requestTime } from '@/lib/data/clock'
import { getGroup } from '@/lib/data/groups'
import { getDashboard } from '@/lib/data/stats'
import { getViewer } from '@/lib/data/viewer'
import { dayOf, formatDayShort, formatDuration, plural, shortName } from '@/lib/format'
import { isFiltered, periodStart, readFilters, type StatsFilters } from '@/lib/stats/filters'
import { fairMinimum } from '@/lib/stats/ranking'
import { withPeople } from '@/lib/stats/results'
import { assignColors, losingScores, matchesOverTime, winSlices, winsRace } from '@/lib/stats/series'
import type { GroupDashboard } from '@/lib/types'

export const metadata: Metadata = { title: 'Ranking' }

export default function RankingPage({ params, searchParams }: PageProps<'/grupos/[slug]/dashboard'>) {
  return (
    <Suspense fallback={<RankingSkeleton />}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function Content({ params, searchParams }: PageProps<'/grupos/[slug]/dashboard'>) {
  const [{ slug }, search, now, viewer] = await Promise.all([params, searchParams, requestTime(), getViewer()])
  const group = await getGroup(slug)
  if (!group) notFound()

  const filters = readFilters(search)
  const filtered = isFiltered(filters)
  // O quadro completo alimenta as listas dos filtros; o filtrado, os números.
  const [all, narrowed] = await Promise.all([
    getDashboard(group.id),
    filtered
      ? getDashboard(group.id, { from: periodStart(filters.period, now), player: filters.player ?? undefined, duo: filters.duo ?? undefined, last: filters.last ?? undefined })
      : null,
  ])
  const board = narrowed ?? all
  if (!all || !board) notFound()

  const base = `/grupos/${slug}`
  if (all.totals.matches === 0) {
    return (
      <EmptyState
        title="O ranking começa na primeira partida"
        action={
          <ButtonLink href={all.totals.live > 0 ? base : `${base}/partidas/nova`} look="truco" size="lg">
            {all.totals.live > 0 ? 'Ver a partida ao vivo' : 'Nova partida'}
          </ButtonLink>
        }
      >
        {all.totals.live > 0
          ? 'Tem gente jogando agora. Quando chegar ao doze, vitórias, duplas e gráficos aparecem aqui.'
          : 'Quando alguém chegar ao doze, vitórias, duplas e gráficos aparecem aqui, sozinhos.'}
      </EmptyState>
    )
  }

  const { people } = all
  const played = all.players.map(({ user_id }) => people[user_id]).filter(Boolean).sort((a, b) => a.display_name.localeCompare(b.display_name, 'pt-BR'))
  const pairs = all.duos.filter(({ players }) => players.every((id) => people[id])).map(({ duo_key, players }) => ({ key: duo_key, players: players.map((id) => people[id]) }))

  return (
    <StatsFilterBar filters={filters} players={played} duos={pairs} found={board.totals.matches}>
      {board.totals.matches === 0 ? (
        <EmptyState title="Nenhuma partida assim">Mude o período ou limpe os filtros para ver os números do grupo.</EmptyState>
      ) : (
        <Board
          board={board}
          regulars={leaders(all)}
          filters={filters}
          groupId={group.id}
          members={group.members.map(({ id }) => id)}
          viewerId={viewer.id}
          now={now}
          base={base}
        />
      )}
    </StatsFilterBar>
  )
}

/** Quem tem cor nos gráficos: os que mais vencem, até acabarem as cores. */
function leaders({ players, people }: GroupDashboard) {
  return players.filter(({ user_id }) => people[user_id]).slice(0, SERIES.length).map(({ user_id }) => user_id)
}

function Board({
  board,
  regulars,
  filters,
  groupId,
  members,
  viewerId,
  now,
  base,
}: {
  board: GroupDashboard
  regulars: string[]
  filters: StatsFilters
  groupId: string
  members: string[]
  viewerId: string
  now: number
  base: string
}) {
  const { people, totals, results } = board
  const players = board.players.filter(({ user_id }) => people[user_id])
  const current = new Set(members)

  const race = winsRace(players, results)
  const colors = assignColors(leaders(board), regulars, SERIES)
  const runners = race.runners.map((runner) => ({ ...runner, player: people[runner.id], color: colors.get(runner.id) ?? null }))

  const minimum = fairMinimum(players)
  const rows = players.map((stats) => ({ player: people[stats.user_id], stats }))
  const steady = rows.filter(({ stats }) => stats.matches >= minimum).sort((a, b) => b.stats.win_rate - a.stats.win_rate || b.stats.matches - a.stats.matches)

  const time = matchesOverTime(board.daily, dayOf(now))
  const scores = losingScores(results)
  const mostCommon = scores.indexOf(Math.max(...scores))

  return (
    <div className="flex flex-col gap-11">
      <div className="flex flex-col gap-6">
        <Totals totals={totals} rate={chosenRate(board, filters, viewerId)} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-5">
          <Highlights players={players} duos={board.duos} people={people} groupId={groupId} />
          <Pitocos players={players.filter(({ user_id }) => current.has(user_id))} people={people} groupId={groupId} />
        </div>
      </div>
      <PlayerRanking players={players} people={people} viewerId={viewerId} groupId={groupId} />
      <DuoRanking duos={board.duos} people={people} />

      <Section title="Gráficos" className="mt-0">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <WinsRace race={race} runners={runners} className="md:col-span-2" />
          <WinsLosses rows={rows} groupId={groupId} />
          <WinRates rows={steady} groupId={groupId} minimum={minimum} />
          <WinsShare slices={winSlices(runners.map(({ player, color }, index) => ({ player, color, wins: players[index].wins })))} className="md:col-span-2" />
          <ColumnChart
            title="Partidas ao longo do tempo"
            note={`Quantas terminaram por ${time.unit}.${totals.avg_duration_seconds === null ? '' : ` Cada uma leva ${formatDuration(totals.avg_duration_seconds)}, em média.`}`}
            summary={`Partidas por ${time.unit}. Total: ${totals.matches}.`}
            bars={time.buckets.map(({ from, to, matches }) => ({
              label: time.unit === 'mês' ? monthOf(from) : formatDayShort(from),
              value: matches,
              reading: { title: time.unit === 'mês' ? monthOf(from) : from === to ? formatDayShort(from) : `${formatDayShort(from)} a ${formatDayShort(to)}`, text: plural(matches, 'partida', 'partidas') },
            }))}
            table={{
              head: [time.unit === 'dia' ? 'Dia' : time.unit === 'semana' ? 'Semana' : 'Mês', 'Partidas'],
              rows: time.buckets.filter(({ matches }) => matches > 0).map(({ from, matches }) => [time.unit === 'mês' ? monthOf(from) : formatDayShort(from), matches]).reverse(),
            }}
          />
          <ColumnChart
            title="Como as partidas terminam"
            note={`Pontos de quem perdeu. O placar mais comum é 12 a ${mostCommon}.`}
            summary={`Distribuição dos resultados. O placar mais comum é 12 a ${mostCommon}.`}
            bars={scores.map((matches, score) => ({ label: String(score), value: matches, reading: { title: `12 a ${score}`, text: plural(matches, 'partida', 'partidas') } }))}
            table={{ head: ['Placar', 'Partidas'], rows: scores.map((matches, score) => [`12 a ${score}`, matches]) }}
          />
        </div>
      </Section>

      <Section title="Últimos resultados" action={<MoreLink href={`${base}/partidas`}>Ver histórico</MoreLink>} className="mt-0">
        <ResultList results={withPeople(results.slice(0, 5), people)} now={now} />
      </Section>
    </div>
  )
}

const month = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit', timeZone: 'America/Sao_Paulo' })
function monthOf(day: string) {
  return month.format(new Date(`${day}T12:00:00-03:00`)).replace('.', '').replace(' de ', ' ')
}

/** O aproveitamento em foco: da dupla ou do jogador escolhido. Sem filtro, o de quem está olhando. */
function chosenRate({ players, duos, people }: GroupDashboard, { player, duo }: StatsFilters, viewerId: string) {
  const pair = duos.find(({ duo_key }) => duo_key === duo)
  if (pair) return { value: pair.win_rate, label: 'aproveitamento da dupla' }
  const id = player ?? viewerId
  const one = players.find(({ user_id }) => user_id === id)
  if (!one) return null
  return { value: one.win_rate, label: id === viewerId ? 'seu aproveitamento' : `aproveitamento de ${shortName(people[id].display_name)}` }
}

function RankingSkeleton() {
  return (
    <>
      <LoadingNote>Fazendo as contas</LoadingNote>
      <Skeleton className="h-12 rounded-[14px]" />
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
      <Skeleton className="mt-8 h-32" />
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-40 rounded-card" />
        ))}
      </div>
    </>
  )
}
