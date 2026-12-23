import { PlayerButton } from '@/components/player/player-card'
import { PlayerAvatar } from '@/components/ui/avatar'
import { cn } from '@/lib/cn'
import { formatPercent, shortName } from '@/lib/format'
import { rankPitocos } from '@/lib/stats/ranking'
import type { People, PlayerStats } from '@/lib/types'

/** O rosto: size-17. */
const HEAD = '4.25rem'
/** Topo da régua, em aproveitamento. */
const TOP = 60
const MARKS = [0, 10, 20, 30, 40]
const EXCUSES = ['só de banquinho', 'na ponta do pé', 'quase alcança']

/** Altura de uma marca. O zero fica na altura de uma cabeça no chão. */
const at = (rate: number) => `calc(${HEAD} + (100% - ${HEAD}) * ${(Math.min(TOP, rate) / TOP).toFixed(4)})`

/**
 * A régua do pitoco: a altura de cada um é o próprio aproveitamento, e a mesa fica nos 50%.
 * Quem ganha menos da metade não alcança a mesa; o mais baixinho leva a faixa.
 */
export function Pitocos({ players, people, groupId, className }: { players: PlayerStats[]; people: People; groupId: string; className?: string }) {
  const worst = rankPitocos(players.filter(({ user_id }) => people[user_id]))
  if (worst.length === 0) return null
  return (
    <section aria-labelledby="pitoco" className={cn('flex min-w-0 flex-col rounded-[20px] bg-felt-850 px-4 pt-4 pb-5 sm:px-5 sm:pt-5', className)}>
      <h2 id="pitoco" className="type-display text-[1.6rem]">
        Ranking do Mais Pitoco
      </h2>
      <p className="mt-1.5 text-[0.95rem] leading-snug text-fog">Os três que menos ganham. Quem vence menos da metade não alcança a mesa.</p>

      <div className="relative mt-5 min-h-60 flex-1" aria-hidden="true">
        {MARKS.map((mark) => (
          <span key={mark} className={cn('absolute right-0 left-9 border-t', mark === 0 ? 'border-ivory/25' : 'border-dashed border-ivory/14')} style={{ bottom: at(mark) }}>
            <span className="absolute right-full -translate-y-1/2 pr-2 text-[0.8rem] text-fog tabular">{mark}%</span>
          </span>
        ))}
        <span className="absolute right-0 left-9 h-2 translate-y-1 rounded-full bg-[#9a6a3c] shadow-[inset_0_1px_0_rgb(255_255_255/.28),0_3px_0_#6b4524]" style={{ bottom: at(50) }}>
          <span className="absolute top-1/2 right-full -translate-y-1/2 pr-2 text-[0.8rem] text-ivory tabular">50%</span>
          <span className="absolute right-1 bottom-full mb-1 type-label text-[0.85rem] text-ivory">a mesa</span>
        </span>
        <span className="absolute inset-x-0 bottom-0 border-t border-ivory/45" />
        <div className="absolute inset-0 left-9 grid grid-cols-3">
          {worst.map((stats, index) => (
            <div key={stats.user_id} className="relative">
              <div className="absolute inset-x-0 bottom-0 flex flex-col items-center" style={{ height: at(stats.win_rate) }}>
                {index === 0 && (
                  <span className="absolute bottom-full z-1 mb-1.5 rounded-md bg-canary px-2 py-1 type-label text-[0.82rem] leading-none whitespace-nowrap text-ink">Mais pitoco</span>
                )}
                {/* Os ombros crescem do chão até a cabeça: com 0%, só a cabeça fica de fora. */}
                <span className="absolute bottom-0 w-14 rounded-t-3xl bg-felt-500 shadow-[inset_0_2px_0_rgb(251_247_236/.12)]" style={{ top: `calc(${HEAD} - 0.75rem)` }} />
                <PlayerAvatar player={people[stats.user_id]} className="relative size-17 rounded-full shadow-[0_0_0_3px_var(--color-felt-850)]" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <ol className="mt-3 ml-9 grid grid-cols-3">
        {worst.map((stats, index) => {
          const player = people[stats.user_id]
          return (
            <li key={player.id} className="min-w-0">
              <PlayerButton
                player={player}
                groupId={groupId}
                aria-label={`${index + 1}º mais pitoco: ${player.display_name}, ${formatPercent(stats.win_rate)} de vitórias em ${stats.matches} partidas. Ver a carta`}
                className="flex w-full flex-col items-center px-1 py-1.5 text-center leading-tight transition-colors hover:bg-ivory/5"
              >
                <span className="max-w-full truncate type-label text-[1.02rem]">{shortName(player.display_name)}</span>
                <span className="mt-1 type-display text-[1.6rem] text-copas-light tabular">{formatPercent(stats.win_rate)}</span>
                <span className="mt-0.5 text-[0.88rem] text-balance text-fog">{stats.win_rate < 50 ? EXCUSES[index] : 'até alcança'}</span>
              </PlayerButton>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
