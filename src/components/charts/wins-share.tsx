'use client'

import { PlayerAvatar } from '@/components/ui/avatar'
import { formatPercent, plural, shortName } from '@/lib/format'
import type { Slice } from '@/lib/stats/series'
import { ChartFrame, Legend, Tip, TipRow, useScrub } from './frame'

const HEIGHT = 92
const BAR = 60
const GAP = 2

/** Como as vitórias se dividem entre os participantes: uma barra inteira, uma fatia para cada. */
export function WinsShare({ slices, className }: { slices: Slice[]; className?: string }) {
  const total = slices.reduce((sum, { wins }) => sum + wins, 0)
  const share = (wins: number) => formatPercent(Math.round((1000 * wins) / total) / 10)
  return (
    <ChartFrame
      title="Divisão das vitórias"
      note="Que parte das vitórias ficou com cada um."
      height={HEIGHT}
      className={className}
      legend={<Legend shape="bar" items={slices.map(({ label, color }) => ({ label, color }))} />}
      table={{ head: ['Jogador', 'Vitórias', 'Parte'], rows: slices.map(({ player, label, wins }) => [player?.display_name ?? label, wins, share(wins)]) }}
    >
      {(width) => <Plot width={width} slices={slices} total={total} share={share} />}
    </ChartFrame>
  )
}

function Plot({ width, slices, total, share }: { width: number; slices: Slice[]; total: number; share: (wins: number) => string }) {
  const room = width - GAP * (slices.length - 1)
  const widths = slices.map(({ wins }) => (room * wins) / total)
  const bars = slices.map((slice, position) => ({ ...slice, width: widths[position], left: widths.slice(0, position).reduce((sum, before) => sum + before + GAP, 0) }))
  const { index, bind } = useScrub(bars.map((bar) => bar.left + bar.width / 2))
  const current = index === null ? null : bars[index]
  return (
    <>
      <div role="img" aria-label={`Divisão das vitórias. ${slices.map(({ player, label, wins }) => `${player?.display_name ?? label}: ${share(wins)}`).join('. ')}.`}>
        {bars.map(({ player, label, color, wins, ...bar }, position) => (
          <span key={label} className="absolute top-0" style={{ left: bar.left, width: bar.width }}>
            <span
              className="grid place-items-center transition-opacity duration-150"
              style={{
                height: BAR,
                background: color,
                borderRadius: `${position === 0 ? 4 : 0}px ${position === bars.length - 1 ? '4px 4px' : '0 0'} ${position === 0 ? 4 : 0}px`,
                opacity: index === null || index === position ? 1 : 0.5,
              }}
            >
              {player && bar.width >= 38 && <PlayerAvatar player={player} className="size-8 rounded-full ring-2 ring-felt-850" />}
            </span>
            {bar.width >= 34 && <span className="mt-2 block text-center text-[0.95rem] tabular">{`${Math.round((100 * wins) / total)}%`}</span>}
          </span>
        ))}
      </div>
      <div {...bind} role="group" aria-label="Percorrer as fatias com as setas" />
      {current && (
        <Tip x={current.left + current.width / 2} width={width}>
          <TipRow color={current.color} shape="bar" value={share(current.wins)} label={current.player ? shortName(current.player.display_name) : current.label} />
          <span className="block text-fog">{plural(current.wins, 'vitória', 'vitórias')}</span>
        </Tip>
      )}
      <p className="sr-only" aria-live="polite">
        {current && `${current.player?.display_name ?? current.label}: ${share(current.wins)}, ${plural(current.wins, 'vitória', 'vitórias')}`}
      </p>
    </>
  )
}
