'use client'

import { PencilSimpleIcon } from '@phosphor-icons/react/dist/ssr'
import { useState, type ReactNode } from 'react'
import { MoreLink, Section } from '@/components/app/page'
import { BalanceChart } from '@/components/charts/balance'
import { LOSS, WIN } from '@/components/charts/palette'
import { ResultList } from '@/components/match/result-row'
import { CardStage } from '@/components/player/card-stage'
import { Cartinha } from '@/components/player/cartinha'
import { Figure } from '@/components/player/figure'
import { PlayerButton, Versus } from '@/components/player/player-card'
import { PlayerAvatar } from '@/components/ui/avatar'
import { Button, ButtonLink } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/cn'
import { formatNumber, formatPercent, plural, shortName } from '@/lib/format'
import { buildCard, details, tierNote } from '@/lib/stats/card'
import { balanceSteps, bestPartners, companions, findRivals, type Companion } from '@/lib/stats/profile'
import { withPeople } from '@/lib/stats/results'
import type { People, PlayerProfile, PlayerStats, ResultItem } from '@/lib/types'

const FIRST_RESULTS = 6

/** A página do jogador. Os números trocam na hora entre o geral e cada grupo. */
export function ProfileView({ profile, viewerId, now, back }: { profile: PlayerProfile; viewerId: string; now: number; back?: ReactNode }) {
  const { player, people } = profile
  const self = player.id === viewerId
  const [scope, setScope] = useState('geral')
  const played = profile.groups.filter((entry) => entry.stats)
  // Com um grupo só, o geral e o grupo são a mesma coisa.
  const current = played.find(({ group }) => group.id === scope) ?? null
  const stats = current ? current.stats : profile.overall
  const card = buildCard(stats)
  const results = current ? profile.results.filter(({ group_id }) => group_id === current.group.id) : profile.results
  const company = companions(profile.others, current?.group.id ?? null)

  return (
    <div className="lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-x-14">
      <div className="lg:sticky lg:top-10 lg:self-start">
        {back}
        <CardStage key={current?.group.id ?? 'geral'} className="mx-auto w-[min(68vw,17rem)] lg:w-full">
          <Cartinha player={player} card={card} group={current?.group} />
        </CardStage>
        {stats && <p className="mx-auto mt-4 max-w-[34ch] text-center text-[0.95rem] leading-snug text-balance text-fog">{tierNote(card)}</p>}
        {self && (
          <ButtonLink href="/conta" look="pano" icon={<PencilSimpleIcon weight="bold" className="text-lg" />} className="mx-auto mt-4 flex w-fit lg:w-full">
            Mudar meu truqueiro
          </ButtonLink>
        )}
      </div>

      <div className="mt-7 min-w-0 lg:mt-0">
        <header>
          <h1 className="type-display text-[2.6rem] break-words lg:text-[3.6rem]">{player.display_name}</h1>
          <p className="mt-1.5 text-fog">@{player.tag}</p>
        </header>
        {played.length > 1 && (
          <Segmented
            label="De onde vêm os números"
            scroll
            value={current?.group.id ?? 'geral'}
            onChange={setScope}
            options={[{ value: 'geral', label: 'Geral' }, ...played.map(({ group }) => ({ value: group.id, label: group.name }))]}
            className="mt-5 w-fit"
          />
        )}

        {stats ? (
          <>
            <Record stats={stats} />
            {profile.versus && <VersusNote profile={profile} />}
            <Section title="Mais estatísticas">
              <Details stats={stats} />
            </Section>
            <BalanceChart steps={balanceSteps(results, player.id, stats)} player={player.id} people={people} className="mt-9" />
            <Company list={company} people={people} groupId={current?.group.id} />
            <LastMatches key={current?.group.id ?? 'geral'} results={withGroups(results, profile)} now={now} showGroup={!current && played.length > 1} player={player.id} total={stats.matches} history={current?.group.slug} />
          </>
        ) : (
          <EmptyState
            className="mt-7"
            title={self ? 'Sua carta está em branco' : 'Carta em branco'}
            action={
              self && (
                <ButtonLink href="/nova" look="truco" size="lg">
                  Nova partida
                </ButtonLink>
              )
            }
          >
            {self ? 'Termine a primeira partida e as suas estatísticas, gráficos e retrospectos aparecem aqui.' : `${player.display_name} ainda não terminou nenhuma partida com você no grupo.`}
          </EmptyState>
        )}
      </div>
    </div>
  )
}

function withGroups(results: PlayerProfile['results'], { people, groups }: PlayerProfile): ResultItem[] {
  return withPeople(results, people).map((result) => ({ ...result, group: groups.find(({ group }) => group.id === result.group_id)?.group }))
}

/** Vitórias e derrotas em uma barra só, e os números principais. */
function Record({ stats }: { stats: PlayerStats }) {
  return (
    <section aria-label="Retrospecto" className="mt-7">
      <div className="flex items-baseline justify-between gap-4 text-[1.02rem]">
        <span className="type-label">{plural(stats.wins, 'vitória', 'vitórias')}</span>
        <span className="text-fog">{plural(stats.losses, 'derrota', 'derrotas')}</span>
      </div>
      <div className="mt-2 flex h-3.5 gap-0.5" aria-hidden="true">
        {stats.wins > 0 && <span className="rounded-l-[4px] last:rounded-r-[4px]" style={{ flex: stats.wins, background: WIN }} />}
        {stats.losses > 0 && <span className="rounded-r-[4px] first:rounded-l-[4px]" style={{ flex: stats.losses, background: LOSS }} />}
      </div>
      <dl className="mt-6 grid grid-cols-3 gap-x-4 gap-y-6">
        <Figure value={formatPercent(stats.win_rate)} label="aproveitamento" />
        <Figure value={formatNumber(stats.matches)} label={stats.matches === 1 ? 'partida' : 'partidas'} />
        <Figure value={formatNumber(stats.points)} label="pontos" />
        <Figure value={<Streak length={stats.best_win_streak} won />} label="melhor sequência" />
        <Figure value={<Streak length={stats.worst_loss_streak} />} label="pior sequência" />
        <Figure value={<Streak length={Math.abs(stats.current_streak)} won={stats.current_streak > 0} />} label="sequência agora" tone={stats.current_streak > 1 ? 'canario' : undefined} />
      </dl>
    </section>
  )
}

/** "13 V": treze vitórias seguidas. */
function Streak({ length, won = false }: { length: number; won?: boolean }) {
  return (
    <>
      {length}
      <span className="ml-1.5 text-[1.5rem] opacity-70" aria-hidden="true">
        {won ? 'V' : 'D'}
      </span>
      <span className="sr-only">{won ? ' vitórias seguidas' : ' derrotas seguidas'}</span>
    </>
  )
}

function VersusNote({ profile }: { profile: PlayerProfile }) {
  const { against, together } = profile.versus!
  if (against.matches + together.matches === 0) return null
  return (
    <div className="mt-7 rounded-2xl bg-felt-850 px-5 py-4">
      <h2 className="type-label text-[1.05rem]">Vocês dois</h2>
      <Versus profile={profile} />
    </div>
  )
}

/** O que não coube na carta. */
function Details({ stats }: { stats: PlayerStats }) {
  return (
    <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
      {details(stats).map(({ value, label, note }) => (
        <div key={label} className="grid grid-cols-[4.4rem_minmax(0,1fr)] grid-rows-[auto_1fr] gap-x-3.5">
          <dt className="col-start-2 type-label text-[1.02rem] leading-tight">{label}</dt>
          <dd className="col-start-1 row-span-2 row-start-1 type-display text-[2.3rem] tabular">{value}</dd>
          <dd className="col-start-2 mt-0.5 text-[0.92rem] leading-snug text-fog">{note}</dd>
        </div>
      ))}
    </dl>
  )
}

function Company({ list, people, groupId }: { list: Companion[]; people: People; groupId?: string }) {
  const partners = bestPartners(list).filter(({ user_id }) => people[user_id])
  const { customer, nemesis } = findRivals(list.filter(({ user_id }) => people[user_id]))
  return (
    <>
      {partners.length > 0 && (
        <Section title="Melhores parceiros">
          <ul className="divide-y divide-ivory/8">
            {partners.slice(0, 5).map(({ user_id, together, together_wins }) => (
              <li key={user_id}>
                <PlayerButton player={people[user_id]} groupId={groupId} className="flex w-full items-center gap-3 px-1 py-2.5 transition-colors hover:bg-ivory/5">
                  <PlayerAvatar player={people[user_id]} className="size-11" />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate type-label text-[1.05rem]">{people[user_id].display_name}</span>
                    <span className="mt-0.5 block text-[0.92rem] text-fog">{plural(together, 'partida junto', 'partidas juntos')}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block type-display text-[1.6rem] tabular">{together_wins}</span>
                    <span className="block text-[0.82rem] leading-tight text-fog">{together_wins === 1 ? 'vitória' : 'vitórias'}</span>
                  </span>
                </PlayerButton>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {(customer || nemesis) && (
        <Section title="Rivais">
          <ul className="grid grid-cols-2 gap-3">
            {customer && <Rival title="Freguês" note="de quem mais ganha" rival={customer} people={people} groupId={groupId} />}
            {nemesis && <Rival title="Carrasco" note="para quem mais perde" rival={nemesis} people={people} groupId={groupId} bad />}
          </ul>
        </Section>
      )}
    </>
  )
}

function Rival({ title, note, rival, people, groupId, bad }: { title: string; note: string; rival: Companion; people: People; groupId?: string; bad?: boolean }) {
  const player = people[rival.user_id]
  const losses = rival.against - rival.against_wins
  return (
    <li className="min-w-0">
      <PlayerButton
        player={player}
        groupId={groupId}
        aria-label={`${title}, ${note}: ${player.display_name}. ${rival.against_wins} a ${losses}. Ver a carta`}
        className="flex size-full flex-col rounded-card bg-ivory px-4 pt-3.5 pb-4 text-ink shadow-card transition-transform duration-200 ease-carta hover:-translate-y-0.5"
      >
        <span className="type-label text-[1.05rem] leading-tight">{title}</span>
        <span className="text-[0.88rem] leading-snug text-ink-soft">{note}</span>
        <span className="mt-4 flex items-end justify-between gap-2">
          <PlayerAvatar player={player} className="size-13" />
          <span className={cn('type-display text-[2.2rem] tabular', bad && 'text-copas')}>
            {rival.against_wins}
            <span className="mx-1 text-[1.3rem] text-ink-soft">a</span>
            {losses}
          </span>
        </span>
        <span className="mt-2.5 w-full truncate type-label text-[1.05rem]">{shortName(player.display_name)}</span>
      </PlayerButton>
    </li>
  )
}

function LastMatches({ results, now, showGroup, player, total, history }: { results: ResultItem[]; now: number; showGroup: boolean; player: string; total: number; history?: string }) {
  const [everything, setEverything] = useState(false)
  const shown = everything ? results : results.slice(0, FIRST_RESULTS)
  return (
    <Section title="Últimas partidas" action={history && <MoreLink href={`/grupos/${history}/partidas?jogador=${player}`}>Ver no histórico</MoreLink>}>
      <ResultList results={shown} now={now} showGroup={showGroup} highlight={player} />
      {results.length > shown.length && (
        <Button look="pano" size="lg" className="mt-4 w-full" onClick={() => setEverything(true)}>
          {results.length < total ? `Ver as últimas ${results.length}` : `Ver todas (${results.length})`}
        </Button>
      )}
    </Section>
  )
}
