'use client'

import { ChartBarIcon, TableIcon } from '@phosphor-icons/react/dist/ssr'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { Skeleton } from '@/components/ui/feedback'
import { cn } from '@/lib/cn'

export type ChartTable = { head: string[]; rows: (string | number)[][] }

/**
 * Moldura de todo gráfico: título, legenda, o desenho na largura exata da tela e o mesmo
 * conteúdo em tabela, para quem prefere números ou usa leitor de tela.
 */
export function ChartFrame({
  title,
  note,
  legend,
  table,
  height,
  children,
  className,
}: {
  title: string
  note?: ReactNode
  legend?: ReactNode
  table: ChartTable
  height: number
  children: (width: number) => ReactNode
  className?: string
}) {
  const [asTable, setAsTable] = useState(false)
  const [width, setWidth] = useState(0)
  const area = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const element = area.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(element)
    setWidth(Math.round(element.getBoundingClientRect().width))
    return () => observer.disconnect()
  }, [asTable])

  return (
    <figure className={cn('flex min-w-0 flex-col rounded-[20px] bg-felt-850 px-4 pt-4 pb-4 sm:px-5 sm:pt-5', className)}>
      <figcaption className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block type-label text-[1.12rem] leading-snug">{title}</span>
          {note && <span className="mt-0.5 block text-[0.9rem] leading-snug text-fog">{note}</span>}
        </span>
        <button
          type="button"
          aria-pressed={asTable}
          aria-label={asTable ? `Ver ${title} em gráfico` : `Ver ${title} em tabela`}
          title={asTable ? 'Ver em gráfico' : 'Ver em tabela'}
          onClick={() => setAsTable((value) => !value)}
          className="-mt-1.5 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-xl text-fog-dim transition-colors hover:bg-ivory/8 hover:text-ivory"
        >
          {asTable ? <ChartBarIcon weight="bold" /> : <TableIcon weight="bold" />}
        </button>
      </figcaption>
      {asTable ? (
        <Table data={table} />
      ) : (
        <>
          {legend && <div className="mt-3">{legend}</div>}
          <div ref={area} className="relative mt-4 min-w-0" style={{ minHeight: height }}>
            {/* O desenho depende da largura da tela: até o aplicativo assumir a página, fica o sinal de que vem algo. */}
            {width > 0 ? children(width) : <Skeleton className="absolute inset-0" />}
          </div>
        </>
      )}
    </figure>
  )
}

function Table({ data }: { data: ChartTable }) {
  return (
    <div className="mt-4 max-h-80 overflow-auto overscroll-contain">
      <table className="w-full border-collapse text-[0.95rem]">
        <thead>
          <tr>
            {data.head.map((label, index) => (
              <th key={label} scope="col" className={cn('sticky top-0 bg-felt-850 pb-2 font-normal text-fog', index === 0 ? 'text-left' : 'pl-4 text-right')}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, line) => (
            <tr key={line} className="border-t border-ivory/8">
              {row.map((cell, index) =>
                index === 0 ? (
                  <th key={index} scope="row" className="py-2 text-left font-normal">
                    {cell}
                  </th>
                ) : (
                  <td key={index} className="py-2 pl-4 text-right tabular">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Legend({ items, shape = 'line' }: { items: { label: string; color: string }[]; shape?: 'line' | 'bar' }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[0.9rem]">
      {items.map(({ label, color }) => (
        <li key={label} className="flex min-w-0 items-center gap-2">
          <Key color={color} shape={shape} />
          <span className="truncate">{label}</span>
        </li>
      ))}
    </ul>
  )
}

export function Key({ color, shape = 'line' }: { color: string; shape?: 'line' | 'bar' }) {
  return <span className={cn('shrink-0', shape === 'line' ? 'h-[3px] w-4 rounded-full' : 'size-3 rounded-[4px]')} style={{ background: color }} aria-hidden="true" />
}

/** A leitura do ponto sob o dedo. Fica dentro do gráfico, do lado que tiver mais espaço. */
export function Tip({ x, width, children, top = 0 }: { x: number; width: number; children: ReactNode; top?: number }) {
  const right = x > width / 2
  const room = (right ? x : width - x) - TIP_GAP
  return (
    <div
      className="pointer-events-none absolute z-10 min-w-28 rounded-xl bg-felt-600 px-3 py-2 text-[0.9rem] leading-snug shadow-[0_10px_24px_-8px_rgb(0_0_0/.8),inset_0_1px_0_rgb(251_247_236/.14)]"
      style={{ top, maxWidth: Math.min(room, width * 0.7), ...(right ? { right: width - x + TIP_GAP } : { left: x + TIP_GAP }) }}
      aria-hidden="true"
    >
      {children}
    </div>
  )
}
const TIP_GAP = 10

export function TipRow({ color, value, label, shape }: { color?: string; value: ReactNode; label: ReactNode; shape?: 'line' | 'bar' }) {
  return (
    <span className="flex items-center gap-2">
      {color && <Key color={color} shape={shape} />}
      <strong className="type-label tabular">{value}</strong>
      <span className="truncate text-fog">{label}</span>
    </span>
  )
}

/** Quanto o dedo anda de lado até ficar claro que ele quer o gráfico, e não a página. */
const SLIP = 8

/**
 * Percorre as posições do gráfico com o ponteiro, as setas ou o dedo. O dedo que está só
 * rolando a página não mexe em nada: vale o toque parado e o arrasto de lado, e a leitura
 * some quando a página volta a rolar.
 */
export function useScrub(positions: number[]) {
  const [picked, setPicked] = useState<number | null>(null)
  const index = picked !== null && picked < positions.length ? picked : null
  const finger = useRef<{ from: number; sideways: boolean } | null>(null)

  const reading = index !== null
  useEffect(() => {
    if (!reading) return
    const close = () => setPicked(null)
    window.addEventListener('scroll', close, { passive: true })
    return () => window.removeEventListener('scroll', close)
  }, [reading])

  function pick(event: MouseEvent<HTMLElement>) {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left
    let best = 0
    positions.forEach((position, candidate) => {
      if (Math.abs(position - x) < Math.abs(positions[best] - x)) best = candidate
    })
    setPicked(best)
  }

  return {
    index,
    bind: {
      tabIndex: 0,
      className: 'absolute inset-0 cursor-crosshair touch-pan-y rounded-lg',
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        finger.current = event.pointerType === 'touch' ? { from: event.clientX, sideways: false } : null
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType !== 'touch') return pick(event)
        if (!finger.current) return
        finger.current.sideways ||= Math.abs(event.clientX - finger.current.from) > SLIP
        if (finger.current.sideways) pick(event)
      },
      // O navegador só dá o clique quando foi mesmo um toque: não ao rolar, nem ao parar a rolagem.
      onClick: pick,
      // Virou rolagem no meio do caminho.
      onPointerCancel: () => setPicked(null),
      onPointerLeave: (event: PointerEvent<HTMLElement>) => {
        finger.current = null
        if (event.pointerType !== 'touch') setPicked(null)
      },
      onBlur: () => setPicked(null),
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        const last = positions.length - 1
        const moves: Record<string, number> = { ArrowRight: Math.min(last, (index ?? -1) + 1), ArrowLeft: Math.max(0, (index ?? last + 1) - 1), Home: 0, End: last }
        if (event.key === 'Escape') setPicked(null)
        else if (event.key in moves) {
          event.preventDefault()
          setPicked(moves[event.key])
        }
      },
    },
  }
}
