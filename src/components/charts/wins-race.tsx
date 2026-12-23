'use client'

import { PlayerAvatar } from '@/components/ui/avatar'
import { formatDayShort, shortName } from '@/lib/format'
import type { Race } from '@/lib/stats/series'
import type { Player } from '@/lib/types'
import { ChartFrame, Legend, Tip, TipRow, useScrub } from './frame'
import { GRID, OTHERS, SURFACE } from './palette'
import { countTicks, spread } from './scale'

export type Runner = Race['runners'][number] & { player: Player; color: string | null }

const HEIGHT = 288
const TOP = 16
const BOTTOM = 26
const LEFT = 28
const RIGHT = 40
const FACE = 26

/** Vitórias acumuladas, partida a partida. Quem lidera termina mais alto, com o rosto na ponta. */
export function WinsRace({ race, runners, className }: { race: Race; runners: Runner[]; className?: string }) {
  const leaders = runners.filter(({ color }) => color)
  const rest = runners.length - leaders.length
  return (
    <ChartFrame
      title="Evolução das vitórias"
      note="Quantas cada um já tinha depois de cada partida."
      height={HEIGHT}
      className={className}
      legend={
        <Legend
          items={[
            ...leaders.map(({ player, color }) => ({ label: shortName(player.display_name), color: color! })),
            ...(rest > 0 ? [{ label: rest === 1 ? 'Mais uma pessoa' : `Outros ${rest}`, color: OTHERS }] : []),
          ]}
        />
      }
      table={{
        head: ['Partida', ...leaders.map(({ player }) => shortName(player.display_name))],
        rows: race.steps.slice(1).map(({ label, day }, index) => [`${label}, ${formatDayShort(day!)}`, ...leaders.map(({ wins }) => wins[index + 1])]).reverse(),
      }}
    >
      {(width) => <Plot width={width} race={race} runners={runners} leaders={leaders} />}
    </ChartFrame>
  )
}

function Plot({ width, race, runners, leaders }: { width: number; race: Race; runners: Runner[]; leaders: Runner[] }) {
  const last = race.steps.length - 1
  const ticks = countTicks(Math.max(...runners.map(({ wins }) => wins[last])))
  const top = ticks.at(-1)!
  const x = (index: number) => LEFT + (index / Math.max(1, last)) * (width - LEFT - RIGHT)
  const y = (value: number) => TOP + (1 - value / top) * (HEIGHT - TOP - BOTTOM)
  const { index, bind } = useScrub(race.steps.map((_, position) => x(position)))
  const line = (wins: number[]) => wins.map((value, position) => `${position === 0 ? 'M' : 'L'}${x(position).toFixed(1)} ${y(value).toFixed(1)}`).join('')

  // A data aparece na primeira partida de cada dia, se couber sem encostar na anterior.
  const days: number[] = []
  race.steps.forEach(({ day }, position) => {
    if (day && day !== race.steps[position - 1].day && x(position) - (days.length ? x(days.at(-1)!) : -Infinity) > 58 && x(position) < width - 26) days.push(position)
  })

  const faces = spread(leaders.map(({ wins }) => y(wins[last])), FACE - 2, FACE / 2, HEIGHT - BOTTOM)
  const current = index === null ? null : race.steps[index]
  const reading = index === null ? [] : [...leaders].sort((a, b) => b.wins[index] - a.wins[index])

  return (
    <>
      <svg width={width} height={HEIGHT} role="img" aria-label={`Vitórias acumuladas. ${leaders.map(({ player, wins }) => `${player.display_name}: ${wins[last]}`).join('. ')}.`}>
        {ticks.map((tick) => (
          <g key={tick}>
            <path d={`M${LEFT} ${y(tick)}H${width - RIGHT}`} stroke={GRID} />
            <text x={LEFT - 8} y={y(tick)} dy=".34em" textAnchor="end" fontSize="12" className="fill-fog tabular">
              {tick}
            </text>
          </g>
        ))}
        {/* Perto do fim, a data termina onde a linha termina: à direita ficam os rostos. */}
        {days.map((position) => (
          <text key={position} x={x(position)} y={HEIGHT - 6} textAnchor={x(position) > width - RIGHT - 24 ? 'end' : position === 1 ? 'start' : 'middle'} fontSize="12" className="fill-fog">
            {formatDayShort(race.steps[position].day!)}
          </text>
        ))}
        {current && <path d={`M${x(index!)} ${TOP}V${HEIGHT - BOTTOM}`} stroke="rgb(251 247 236 / .45)" />}
        {runners
          .filter(({ color }) => !color)
          .map(({ id, wins }) => (
            <path key={id} d={line(wins)} fill="none" stroke={OTHERS} strokeWidth="1.5" opacity=".5" />
          ))}
        {leaders.map(({ id, wins, color }, position) => (
          <g key={id}>
            <path d={line(wins)} fill="none" stroke={color!} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
            {/* Do fim da linha até o rosto, quando ele precisou se afastar. */}
            <path d={`M${x(last)} ${y(wins[last])}L${width - RIGHT + 13} ${faces[position]}`} stroke={color!} strokeWidth="1.5" opacity=".7" />
          </g>
        ))}
        {index !== null &&
          leaders.map(({ id, wins, color }) => <circle key={id} cx={x(index)} cy={y(wins[index])} r="4.5" fill={color!} stroke={SURFACE} strokeWidth="2" />)}
      </svg>
      {leaders.map(({ id, player, color }, position) => (
        <span key={id} className="pointer-events-none absolute grid place-items-center rounded-full" style={{ left: width - RIGHT + 12, top: faces[position] - FACE / 2, width: FACE, height: FACE, background: color! }} aria-hidden="true">
          <PlayerAvatar player={player} className="size-5.5" />
        </span>
      ))}
      <div {...bind} role="group" aria-label="Percorrer as partidas com as setas" />
      {current && (
        <Tip x={x(index!)} width={width}>
          <span className="block text-fog">
            {current.label}
            {current.day && `, ${formatDayShort(current.day)}`}
          </span>
          {reading.map(({ id, player, wins, color }) => (
            <TipRow key={id} color={color!} value={wins[index!]} label={shortName(player.display_name)} />
          ))}
        </Tip>
      )}
      <p className="sr-only" aria-live="polite">
        {current && `${current.label}: ${reading.map(({ player, wins }) => `${player.display_name}, ${wins[index!]}`).join('; ')}`}
      </p>
    </>
  )
}
