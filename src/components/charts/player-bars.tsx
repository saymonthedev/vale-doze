'use client'

import { useState, type ReactNode } from 'react'
import { PlayerButton } from '@/components/player/player-card'
import { PlayerAvatar } from '@/components/ui/avatar'
import { cn } from '@/lib/cn'
import { formatPercent, shortName } from '@/lib/format'
import type { Player, PlayerStats } from '@/lib/types'
import { ChartFrame, Legend } from './frame'
import { BASELINE, LOSS, WIN } from './palette'

const FOLDED = 8

export type Row = { player: Player; stats: PlayerStats }

/** Uma linha por pessoa: rosto, nome e a barra. Tocar abre a carta dela. */
function Rows({ rows, groupId, label, children }: { rows: Row[]; groupId: string; label: (row: Row) => string; children: (row: Row) => ReactNode }) {
  const [everyone, setEveryone] = useState(false)
  const shown = everyone ? rows : rows.slice(0, FOLDED)
  return (
    <>
      <ul className="flex flex-col">
        {shown.map((row) => (
          <li key={row.player.id}>
            <PlayerButton
              player={row.player}
              groupId={groupId}
              aria-label={`${row.player.display_name}: ${label(row)}. Ver a carta`}
              className="grid h-11 w-full grid-cols-[7.9rem_minmax(0,1fr)] items-center gap-2 rounded-lg transition-colors hover:bg-ivory/5 sm:grid-cols-[9rem_minmax(0,1fr)]"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <PlayerAvatar player={row.player} className="size-8" />
                <span className="truncate text-[0.95rem]">{shortName(row.player.display_name)}</span>
              </span>
              {children(row)}
            </PlayerButton>
          </li>
        ))}
      </ul>
      {rows.length > FOLDED && (
        <button type="button" onClick={() => setEveryone((value) => !value)} className="mt-1 h-11 w-full rounded-lg type-label text-[0.95rem] text-fog hover:text-ivory">
          {everyone ? 'Mostrar menos' : `Ver a lista inteira (${rows.length})`}
        </button>
      )}
    </>
  )
}

const rowsHeight = (rows: Row[]) => Math.min(rows.length, FOLDED) * 44

/** Vitórias para a direita, derrotas para a esquerda, na mesma escala. */
export function WinsLosses({ rows, groupId, className }: { rows: Row[]; groupId: string; className?: string }) {
  const most = { wins: Math.max(1, ...rows.map(({ stats }) => stats.wins)), losses: Math.max(1, ...rows.map(({ stats }) => stats.losses)) }
  const left = (100 * most.losses) / (most.wins + most.losses)
  return (
    <ChartFrame
      title="Vitórias e derrotas"
      note="Quem pende mais para cada lado."
      height={rowsHeight(rows)}
      className={className}
      legend={<Legend shape="bar" items={[{ label: 'Derrotas', color: LOSS }, { label: 'Vitórias', color: WIN }]} />}
      table={{ head: ['Jogador', 'Vitórias', 'Derrotas', 'Saldo'], rows: rows.map(({ player, stats }) => [player.display_name, stats.wins, stats.losses, stats.wins - stats.losses]) }}
    >
      {() => (
        <Rows rows={rows} groupId={groupId} label={({ stats }) => `${stats.wins} vitórias e ${stats.losses} derrotas`}>
          {({ stats }) => (
            <span className="flex h-full items-center px-6.5 text-[0.95rem] tabular" aria-hidden="true">
              <span className="flex h-full items-center justify-end border-r" style={{ width: `${left}%`, borderColor: BASELINE }}>
                <span className="relative block h-4.5 rounded-l-[4px]" style={{ width: `${(100 * stats.losses) / most.losses}%`, background: LOSS }}>
                  <span className="absolute top-1/2 right-full -translate-y-1/2 pr-1.5 text-fog">{stats.losses}</span>
                </span>
              </span>
              <span className="flex h-full flex-1 items-center">
                <span className="relative block h-4.5 rounded-r-[4px]" style={{ width: `${(100 * stats.wins) / most.wins}%`, background: WIN }}>
                  <span className="absolute top-1/2 left-full -translate-y-1/2 pl-1.5 type-label">{stats.wins}</span>
                </span>
              </span>
            </span>
          )}
        </Rows>
      )}
    </ChartFrame>
  )
}

/** Aproveitamento de cada um, medido a partir da metade: ganhar uma e perder uma. */
export function WinRates({ rows, groupId, minimum, className }: { rows: Row[]; groupId: string; minimum: number; className?: string }) {
  return (
    <ChartFrame
      title="Desempenho de cada um"
      note={`Aproveitamento. A linha do meio é 50%${minimum > 1 ? `, e entra quem jogou ${minimum} ou mais` : ''}.`}
      height={rowsHeight(rows)}
      className={className}
      table={{ head: ['Jogador', 'Aproveitamento', 'Partidas'], rows: rows.map(({ player, stats }) => [player.display_name, formatPercent(stats.win_rate), stats.matches]) }}
    >
      {() => (
        <Rows rows={rows} groupId={groupId} label={({ stats }) => `${formatPercent(stats.win_rate)} de vitórias em ${stats.matches} partidas`}>
          {({ stats }) => {
            const above = stats.win_rate >= 50
            return (
              <span className="grid h-full grid-cols-[minmax(0,1fr)_3.4rem] items-center gap-2 text-[0.95rem]" aria-hidden="true">
                <span className="relative h-full">
                  <span className="absolute inset-y-0 left-1/2 border-l" style={{ borderColor: BASELINE }} />
                  <span
                    className={cn('absolute top-1/2 h-4.5 min-w-[3px] -translate-y-1/2', above ? 'left-1/2 rounded-r-[4px]' : 'right-1/2 rounded-l-[4px]')}
                    style={{ width: `${Math.abs(stats.win_rate - 50)}%`, background: above ? WIN : LOSS }}
                  />
                </span>
                <span className={cn('text-right tabular', above ? 'type-label' : 'text-fog')}>{formatPercent(stats.win_rate)}</span>
              </span>
            )
          }}
        </Rows>
      )}
    </ChartFrame>
  )
}
