'use client'

import { ChartFrame, Tip, useScrub, type ChartTable } from './frame'
import { BASELINE, GRID, WIN } from './palette'
import { columnPath, countTicks } from './scale'

export type ColumnBar = {
  /** Embaixo da coluna. */
  label: string
  value: number
  /** A leitura completa: "12 a 9: 4 partidas". */
  reading: { title: string; text: string }
}

const HEIGHT = 208
const TOP = 10
const BOTTOM = 26
const LEFT = 26

/** Contagens em colunas: partidas por dia, placares por resultado. */
export function ColumnChart({ title, note, bars, table, summary, className }: { title: string; note?: string; bars: ColumnBar[]; table: ChartTable; summary: string; className?: string }) {
  return (
    <ChartFrame title={title} note={note} table={table} height={HEIGHT} className={className}>
      {(width) => <Plot width={width} bars={bars} summary={summary} />}
    </ChartFrame>
  )
}

function Plot({ width, bars, summary }: { width: number; bars: ColumnBar[]; summary: string }) {
  const ticks = countTicks(Math.max(...bars.map(({ value }) => value)))
  const top = ticks.at(-1)!
  const band = (width - LEFT) / bars.length
  const thickness = Math.min(24, Math.max(3, band - Math.max(2, band * 0.28)))
  const center = (index: number) => LEFT + band * (index + 0.5)
  const y = (value: number) => TOP + (1 - value / top) * (HEIGHT - TOP - BOTTOM)
  const { index, bind } = useScrub(bars.map((_, position) => center(position)))
  // Só os rótulos que cabem, contando do último, que é o mais recente.
  const every = Math.max(1, Math.ceil(Math.max(...bars.map(({ label }) => label.length * 6.6 + 10)) / band))
  const current = index === null ? null : bars[index]

  return (
    <>
      <svg width={width} height={HEIGHT} role="img" aria-label={summary}>
        {ticks.map((tick) => (
          <g key={tick}>
            <path d={`M${LEFT} ${y(tick)}H${width}`} stroke={tick === 0 ? BASELINE : GRID} />
            <text x={LEFT - 8} y={y(tick)} dy=".34em" textAnchor="end" fontSize="12" className="fill-fog tabular">
              {tick}
            </text>
          </g>
        ))}
        {bars.map(({ value }, position) => (
          <path key={position} d={columnPath(center(position) - thickness / 2, y(value), thickness, y(0) - y(value))} fill={WIN} opacity={index === null || index === position ? 1 : 0.45} />
        ))}
        {bars.map(({ label }, position) =>
          (bars.length - 1 - position) % every === 0 ? (
            <text key={position} x={center(position)} y={HEIGHT - 6} textAnchor={position === bars.length - 1 && every > 1 ? 'end' : 'middle'} dx={position === bars.length - 1 && every > 1 ? band / 2 : 0} fontSize="12" className="fill-fog tabular">
              {label}
            </text>
          ) : null,
        )}
      </svg>
      <div {...bind} role="group" aria-label="Percorrer as colunas com as setas" />
      {current && (
        <Tip x={center(index!)} width={width}>
          <span className="block text-fog">{current.reading.title}</span>
          <strong className="block type-label">{current.reading.text}</strong>
        </Tip>
      )}
      <p className="sr-only" aria-live="polite">
        {current && `${current.reading.title}: ${current.reading.text}`}
      </p>
    </>
  )
}
