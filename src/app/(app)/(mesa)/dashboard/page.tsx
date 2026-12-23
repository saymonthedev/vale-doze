import { CardsThreeIcon, PlusIcon } from '@phosphor-icons/react/dist/ssr'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { MoreLink, PageFrame, PageTitle, Section } from '@/components/app/page'
import { Chip } from '@/components/brand/chip'
import { PlayingCard } from '@/components/brand/playing-card'
import { GroupRow } from '@/components/group/group-row'
import { JoinForm } from '@/components/group/join-form'
import { LiveCard } from '@/components/match/live-card'
import { ResultList } from '@/components/match/result-row'
import { Cartinha } from '@/components/player/cartinha'
import { MiniStats } from '@/components/player/mini-stats'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, LoadingNote, Skeleton } from '@/components/ui/feedback'
import { cn } from '@/lib/cn'
import { requestTime } from '@/lib/data/clock'
import { getLiveMatches, getMyGroups, getResults } from '@/lib/data/groups'
import { getProfile } from '@/lib/data/stats'
import { getViewer } from '@/lib/data/viewer'
import { shortName, plural } from '@/lib/format'
import { buildCard } from '@/lib/stats/card'

export const metadata: Metadata = { title: 'Início' }

export default function HomePage() {
  return (
    <PageFrame>
      <Suspense fallback={<HomeSkeleton />}>
        <Home />
      </Suspense>
    </PageFrame>
  )
}

async function Home() {
  const viewer = await getViewer()
  const [now, groups, live, results, profile] = await Promise.all([
    requestTime(),
    getMyGroups(),
    getLiveMatches(),
    getResults({ player: viewer.id, limit: 5 }),
    getProfile(viewer.tag),
  ])

  if (groups.length === 0) return <FirstSteps name={viewer.display_name} />

  const mine = live.filter((match) => match.scorer_id === viewer.id || match.players.some((player) => player.id === viewer.id))
  const others = live.filter((match) => !mine.includes(match))
  const groupName = (id: string) => (groups.length > 1 ? groups.find((group) => group.id === id)?.name : undefined)
  const card = buildCard(profile?.overall ?? null)

  return (
    <>
      <PageTitle
        subtitle={
          mine.length > 0
            ? 'Você tem uma partida em andamento.'
            : live.length > 0
              ? `${plural(live.length, 'partida', 'partidas')} ao vivo agora.`
              : 'Ninguém jogando agora. Bora?'
        }
      >
        E aí, {shortName(viewer.display_name)}
      </PageTitle>

      <div className="grid grid-cols-1 gap-x-12 gap-y-9 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {mine.length > 0 && (
            <Section title="Sua partida">
              <div className="grid gap-3">
                {mine.map((match) => (
                  <LiveCard key={match.id} match={match} viewerId={viewer.id} groupName={groupName(match.group_id)} />
                ))}
              </div>
            </Section>
          )}
          {others.length > 0 && (
            <Section title="Ao vivo agora">
              <div className={cn('grid gap-3', others.length > 1 && 'md:grid-cols-2')}>
                {others.map((match) => (
                  <LiveCard key={match.id} match={match} viewerId={viewer.id} groupName={groupName(match.group_id)} />
                ))}
              </div>
            </Section>
          )}
          {live.length === 0 && (
            <ButtonLink href="/nova" look="truco" size="lg" icon={<PlusIcon weight="bold" className="text-xl" />} className="w-full sm:w-auto">
              Nova partida
            </ButtonLink>
          )}

          <Section title="Seus grupos" action={<MoreLink href="/grupos">Ver todos</MoreLink>} className={live.length === 0 ? 'mt-9!' : undefined}>
            <ul className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-1">
              {groups.slice(0, 4).map((group) => (
                <GroupRow key={group.id} group={group} live={live.filter((match) => match.group_id === group.id).length} />
              ))}
            </ul>
          </Section>

          {results.items.length > 0 && (
            <Section title="Suas últimas partidas" action={results.total > results.items.length ? <MoreLink href="/perfil">Ver mais</MoreLink> : undefined}>
              <ResultList results={results.items} now={now} showGroup={groups.length > 1} highlight={viewer.id} />
            </Section>
          )}
        </div>

        <aside className="order-first min-w-0 max-lg:hidden lg:order-none">
          <Link href="/perfil" className="block rounded-[28px] transition-transform duration-200 ease-carta hover:-translate-y-1" aria-label="Ver o seu perfil">
            <Cartinha player={viewer} card={card} />
          </Link>
          {profile?.overall && <MiniStats stats={profile.overall} className="mt-7 px-2" />}
          {!viewer.avatar && <AvatarNudge />}
        </aside>

        {/* No celular, a carta vem depois das partidas, com os números ao lado. */}
        <Section title="Sua carta" className="mt-0 lg:hidden">
          <div className="grid grid-cols-[minmax(0,10.5rem)_minmax(0,1fr)] items-center gap-5">
            <Link href="/perfil" className="block rounded-2xl" aria-label="Ver o seu perfil">
              <Cartinha player={viewer} card={card} />
            </Link>
            {profile?.overall ? (
              <MiniStats stats={profile.overall} />
            ) : (
              <p className="text-fog">Seus atributos aparecem aqui quando a primeira partida terminar.</p>
            )}
          </div>
          {!viewer.avatar && <AvatarNudge />}
        </Section>
      </div>
    </>
  )
}

function AvatarNudge() {
  return (
    <p className="mt-5 text-[0.95rem] text-fog">
      Esse rosto foi sorteado.{' '}
      <Link href="/boas-vindas" className="type-label text-ivory underline decoration-ivory/40 underline-offset-4 hover:decoration-ivory">
        Monte o seu truqueiro
      </Link>
    </p>
  )
}

/** Conta nova: só existem dois caminhos, e os dois estão na tela. */
function FirstSteps({ name }: { name: string }) {
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle subtitle="Toda partida acontece dentro de um grupo. Crie o seu ou entre no da turma.">E aí, {shortName(name)}</PageTitle>
      <EmptyState
        art={
          <span className="flex items-center justify-center" aria-hidden="true">
            <PlayingCard suit="espadas" rank="A" className="h-24 w-17 -rotate-12 text-sm" indexClassName="top-2 left-2 last:right-2 last:bottom-2" />
            <PlayingCard suit="copas" rank="7" className="-ml-7 h-24 w-17 rotate-6 text-sm" indexClassName="top-2 left-2 last:right-2 last:bottom-2" />
            <Chip tone="canario" className="-ml-5 size-13 translate-y-6">
              12
            </Chip>
          </span>
        }
        title="Junte a sua turma"
        action={
          <ButtonLink href="/grupos/novo" size="lg" icon={<CardsThreeIcon weight="bold" className="text-xl" />}>
            Criar grupo
          </ButtonLink>
        }
      >
        Dê um nome, chame o pessoal pelo link e comece a marcar. O ranking se faz sozinho.
      </EmptyState>
      <Section title="Já te mandaram um código?" className="mt-9!">
        <JoinForm />
      </Section>
    </div>
  )
}

function HomeSkeleton() {
  return (
    <>
      <LoadingNote />
      <Skeleton className="h-11 w-56" />
      <Skeleton className="mt-4 h-5 w-72 max-w-full" />
      <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid content-start gap-3">
          <Skeleton className="h-52 rounded-[22px]" />
          <Skeleton className="mt-6 h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
        </div>
        <Skeleton className="hidden aspect-[300/430] rounded-[28px] lg:block" />
      </div>
    </>
  )
}
