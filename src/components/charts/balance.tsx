'use client'

import { duoNames, formatDayShort, dayOf } from '@/lib/format'
import type { BalanceStep } from '@/lib/stats/profile'
import type { People } from '@/lib/types'
import { ChartFrame, Legend, Tip, useScrub } from './frame'
import { BASELINE, GRID, LOSS, SURFACE, WIN } from './palette'
import { balanceTicks } from './scale'

const HEIGHT = 236
const TOP = 12
const BOTTOM = 26
const LEFT = 32
const RIGHT = 14

const signed = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0')

/** O caminho da pessoa: sobe um a cada vitória, desce um a cada derrota. */
export function BalanceChart({ steps, player, people, className }: { steps: BalanceStep[]; player: string; people: People; className?: string }) {
  const played = steps.slice(1)
  return (
    <ChartFrame
      title="Histórico de desempenho"
      note={steps[0].balance === 0 ? 'Sobe um a cada vitória e desce um a cada derrota.' : `As últimas ${played.length} partidas. Sobe um a cada vitória e desce um a cada derrota.`}
      height={HEIGHT}
      className={className}
      legend={<Legend shape="bar" items={[{ label: 'Vitória', color: WIN }, { label: 'Derrota', color: LOSS }]} />}
      table={{
        head: ['Partida', 'Resultado', 'Saldo'],
        rows: played.map((step) => [`${formatDayShort(dayOf(step.result!.finished_at))}, ${name(step)}`, `${step.won ? 'Venceu' : 'Perdeu'} ${score(step)}`, signed(step.balance)]).reverse(),
      }}
    >
      {(width) => <Plot width={width} steps={steps} player={player} people={people} />}
    </ChartFrame>
  )
}

const name = ({ result }: BalanceStep) => result!.name ?? `partida ${result!.number}`
const score = ({ result }: BalanceStep) => `${Math.max(result!.score_a, result!.score_b)} a ${Math.min(result!.score_a, result!.score_b)}`

function Plot({ width, steps, player, people }: { width: number; steps: BalanceStep[]; player: string; people: People }) {
  const last = steps.length - 1
  const values = steps.map(({ balance }) => balance)
  const ticks = balanceTicks(Math.min(...values), Math.max(...values))
  const [low, high] = [ticks[0], ticks.at(-1)!]
  const x = (index: number) => LEFT + (index / Math.max(1, last)) * (width - LEFT - RIGHT)
  const y = (value: number) => TOP + (1 - (value - low) / (high - low)) * (HEIGHT - TOP - BOTTOM)
  const { index, bind } = useScrub(steps.map((_, position) => x(position)))
  const line = values.map((value, position) => `${position === 0 ? 'M' : 'L'}${x(position).toFixed(1)} ${y(value).toFixed(1)}`).join('')
  // Muitas partidas: as fichas encolhem até virarem uma linha com as cores.
  const radius = Math.max(1.75, Math.min(4.5, ((width - LEFT - RIGHT) / Math.max(1, last)) * 0.36))
  const current = index === null ? null : steps[index]
  const team = current?.result ? (current.result.a.includes(player) ? [current.result.a, current.result.b] : [current.result.b, current.result.a]) : null
  const named = (ids: string[]) => duoNames(ids.map((id) => people[id]).filter(Boolean), true)

  const days: number[] = []
  steps.forEach(({ result }, position) => {
    if (!result) return
    const before = steps[position - 1].result
    const fresh = !before || dayOf(before.finished_at) !== dayOf(result.finished_at)
    if (fresh && x(position) - (days.length ? x(days.at(-1)!) : -Infinity) > 62 && x(position) < width - 22) days.push(position)
  })

  return (
    <>
      <svg width={width} height={HEIGHT} role="img" aria-label={`Vitórias menos derrotas, partida a partida. Saldo atual: ${signed(values[last])}.`}>
        {ticks.map((tick) => (
          <g key={tick}>
            <path d={`M${LEFT} ${y(tick)}H${width}`} stroke={tick === 0 ? BASELINE : GRID} />
            <text x={LEFT - 8} y={y(tick)} dy=".34em" textAnchor="end" fontSize="12" className="fill-fog tabular">
              {signed(tick)}
            </text>
          </g>
        ))}
        {days.map((position) => (
          <text key={position} x={x(position)} y={HEIGHT - 6} textAnchor={position < 2 ? 'start' : 'middle'} fontSize="12" className="fill-fog">
            {formatDayShort(dayOf(steps[position].result!.finished_at))}
          </text>
        ))}
        {current && <path d={`M${x(index!)} ${TOP}V${HEIGHT - BOTTOM}`} stroke="rgb(251 247 236 / .45)" />}
        <path d={`${line}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="var(--color-ivory)" opacity=".06" />
        <path d={line} fill="none" stroke="var(--color-ivory)" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" opacity=".7" />
        {steps.map(({ result, won, balance }, position) =>
          result ? (
            <circle key={result.id} cx={x(position)} cy={y(balance)} r={position === index ? 6 : radius} fill={won ? WIN : LOSS} stroke={SURFACE} strokeWidth={radius > 3.4 || position === index ? 2 : 0} />
          ) : null,
        )}
      </svg>
      <div {...bind} role="group" aria-label="Percorrer as partidas com as setas" />
      {current && (
        <Tip x={x(index!)} width={width}>
          {current.result && team ? (
            <>
              <strong className="block type-label">
                {current.won ? 'Venceu' : 'Perdeu'} {score(current)}
              </strong>
              <span className="block text-fog">
                {named(team[0])} contra {named(team[1])}
              </span>
              <span className="block text-fog">
                {formatDayShort(dayOf(current.result.finished_at))}, saldo {signed(current.balance)}
              </span>
            </>
          ) : (
            <span className="block text-fog">{current.balance === 0 ? 'Antes da primeira partida' : `Antes delas, saldo ${signed(current.balance)}`}</span>
          )}
        </Tip>
      )}
      <p className="sr-only" aria-live="polite">
        {current?.result && `${formatDayShort(dayOf(current.result.finished_at))}: ${current.won ? 'venceu' : 'perdeu'} ${score(current)}. Saldo ${signed(current.balance)}`}
      </p>
    </>
  )
}
