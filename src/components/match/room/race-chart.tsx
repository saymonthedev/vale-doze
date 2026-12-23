'use client'

import { ChartFrame, Legend, Tip, TipRow, useScrub } from '@/components/charts/frame'
import { GRID, SIDE_COLOR, SURFACE } from '@/components/charts/palette'
import type { TimelineEntry } from '@/lib/match/timeline'
import type { Side } from '@/lib/types'

type Step = { label: string; score: [number, number]; hand: number | null; change: string | null }

const HEIGHT = 232
const TOP = 12
const BOTTOM = 26
const LEFT = 24
const RIGHT = 34
const TICKS = [0, 3, 6, 9, 12]

/** O placar depois de cada mão. O que foi desfeito não entra. */
function readSteps(entries: TimelineEntry[], names: Record<Side, string>): Step[] {
  const steps: Step[] = [{ label: 'Começo', score: [0, 0], hand: null, change: null }]
  for (const { kind, score, hand, side, points, undone, title } of entries) {
    if (undone || kind === 'inicio' || kind === 'andamento') continue
    const [a, b] = steps[steps.length - 1].score
    const isHand = kind === 'mao' || kind === 'empate'
    if (!isHand && score[0] === a && score[1] === b) continue
    steps.push({
      label: isHand ? `Mão ${hand}` : 'Correção',
      score,
      hand: isHand ? hand : null,
      change: kind === 'mao' && side && points ? `+${points} para ${names[side]}` : title,
    })
  }
  return steps
}

/** A corrida até o doze: duas linhas em degraus, uma para cada dupla. */
export function RaceChart({ entries, names }: { entries: TimelineEntry[]; names: Record<Side, string> }) {
  const steps = readSteps(entries, names)
  return (
    <ChartFrame
      title="Placar depois de cada mão"
      height={HEIGHT}
      legend={<Legend items={(['A', 'B'] as const).map((side) => ({ label: names[side], color: SIDE_COLOR[side] }))} />}
      table={{ head: ['Mão', names.A, names.B], rows: steps.slice(1).map(({ label, score }) => [label.replace('Mão ', ''), score[0], score[1]]) }}
    >
      {(width) => <Plot width={width} steps={steps} names={names} />}
    </ChartFrame>
  )
}

function Plot({ width, steps, names }: { width: number; steps: Step[]; names: Record<Side, string> }) {
  const last = steps.length - 1
  const x = (index: number) => LEFT + (index / Math.max(1, last)) * (width - LEFT - RIGHT)
  const y = (value: number) => TOP + (1 - value / 12) * (HEIGHT - TOP - BOTTOM)
  const { index, bind } = useScrub(steps.map((_, position) => x(position)))
  const line = (team: 0 | 1) => {
    // Empatadas, as duas linhas correm lado a lado em vez de uma esconder a outra.
    const nudge = team === 0 ? -1.25 : 1.25
    return steps.map(({ score }, position) => (position === 0 ? `M${x(0)} ${y(score[team]) + nudge}` : `H${x(position)}V${y(score[team]) + nudge}`)).join('')
  }
  const current = index === null ? null : steps[index]
  const every = steps.length > 24 ? 10 : 5

  return (
    <>
      <svg width={width} height={HEIGHT} role="img" aria-label={`Placar mão a mão. ${names.A}: ${steps[last].score[0]}. ${names.B}: ${steps[last].score[1]}.`}>
        {TICKS.map((tick) => (
          <g key={tick}>
            <path d={`M${LEFT} ${y(tick)}H${width - RIGHT}`} stroke={GRID} />
            <text x={LEFT - 8} y={y(tick)} dy=".34em" textAnchor="end" fontSize="12" className="fill-fog tabular">
              {tick}
            </text>
          </g>
        ))}
        {steps.map(({ hand }, position) =>
          hand !== null && (hand === 1 || hand % every === 0) ? (
            <text key={position} x={x(position)} y={HEIGHT - 6} textAnchor="middle" fontSize="12" className="fill-fog tabular">
              {hand === 1 ? 'mão 1' : hand}
            </text>
          ) : null,
        )}
        {current && <path d={`M${x(index!)} ${TOP}V${HEIGHT - BOTTOM}`} stroke="rgb(251 247 236 / .45)" />}
        {([1, 0] as const).map((team) => (
          <path key={team} d={line(team)} fill="none" stroke={SIDE_COLOR[team === 0 ? 'A' : 'B']} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {([1, 0] as const).map((team) => {
          const at = index ?? last
          const color = SIDE_COLOR[team === 0 ? 'A' : 'B']
          return (
            <g key={team}>
              <circle cx={x(at)} cy={y(steps[at].score[team])} r="5" fill={color} stroke={SURFACE} strokeWidth="2" />
              <text x={x(last) + 11} y={y(steps[last].score[team])} dy=".36em" fontSize="19" className="fill-ivory type-display">
                {steps[last].score[team]}
              </text>
            </g>
          )
        })}
      </svg>
      <div {...bind} role="group" aria-label="Percorrer as mãos com as setas" />
      {current && (
        <Tip x={x(index!)} width={width}>
          <span className="block text-fog">{current.label}</span>
          <TipRow color={SIDE_COLOR.A} value={current.score[0]} label={names.A} />
          <TipRow color={SIDE_COLOR.B} value={current.score[1]} label={names.B} />
          {current.change && <span className="mt-0.5 block text-fog">{current.change}</span>}
        </Tip>
      )}
      <p className="sr-only" aria-live="polite">
        {current && `${current.label}: ${names.A} ${current.score[0]}, ${names.B} ${current.score[1]}`}
      </p>
    </>
  )
}
