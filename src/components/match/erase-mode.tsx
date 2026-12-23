'use client'

import { CheckIcon, TrashIcon } from '@phosphor-icons/react/dist/ssr'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createContext, use, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { plural } from '@/lib/format'
import { EraseSheet } from './erase-sheet'

type Marks = { has: (id: string) => boolean; toggle: (id: string) => void }

const MarksContext = createContext<Marks | null>(null)

/** Para quem lidera: a lista do histórico vira uma lista de marcar, e o que for marcado se apaga. */
export function EraseMode({ groupId, ids, total, children }: { groupId: string; ids: string[]; total: number; children: ReactNode }) {
  const router = useRouter()
  const [on, setOn] = useState(false)
  const [marked, setMarked] = useState<ReadonlySet<string>>(() => new Set())
  const [asking, setAsking] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const guide = useRef<HTMLParagraphElement>(null)
  // Só conta o que está na lista: o que o filtro escondeu ou alguém já apagou fica de fora.
  const chosen = useMemo(() => ids.filter((id) => marked.has(id)), [ids, marked])
  const all = chosen.length === ids.length

  const marks = useMemo<Marks>(
    () => ({
      has: (id) => marked.has(id),
      toggle: (id) =>
        setMarked((current) => {
          const next = new Set(current)
          if (!next.delete(id)) next.add(id)
          return next
        }),
    }),
    [marked],
  )

  function close() {
    setOn(false)
    setMarked(new Set())
  }
  // As telas visitadas continuam montadas, escondidas: ao voltar, a lista está normal de novo.
  const hidden = useEffectEvent(close)
  useLayoutEffect(() => () => hidden(), [])

  /** O botão que abriu volta para a tela só depois do próximo desenho. */
  function leave() {
    close()
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }))
  }

  // A barra de apagar toma o lugar da navegação do aplicativo.
  useLayoutEffect(() => {
    if (!on) return
    const root = document.documentElement
    root.dataset.foco = ''
    guide.current?.focus({ preventScroll: true })
    return () => {
      delete root.dataset.foco
    }
  }, [on])

  return (
    <MarksContext value={on ? marks : null}>
      <div className="mb-5 flex min-h-11 items-center justify-between gap-4">
        {on ? (
          <p key="guia" ref={guide} tabIndex={-1} className="text-ivory outline-none">
            Marque o que quer apagar
          </p>
        ) : (
          <p key="total" className="text-fog">
            {plural(total, 'partida', 'partidas')}
          </p>
        )}
        {on ? (
          <Button key="todas" look="pano" onClick={() => setMarked(new Set(all ? [] : ids))}>
            {all ? 'Desmarcar todas' : 'Marcar todas'}
          </Button>
        ) : (
          <Button key="apagar" ref={opener} look="perigo" icon={<TrashIcon weight="bold" className="text-lg" />} onClick={() => setOn(true)}>
            Apagar partidas
          </Button>
        )}
      </div>
      {children}
      {on && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ivory/10 bg-felt-950 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 lg:left-64 lg:px-10">
          <div className="mx-auto flex max-w-6xl gap-2.5 *:flex-1 lg:justify-end lg:*:max-w-60">
            <Button look="pano" size="lg" onClick={leave}>
              Cancelar
            </Button>
            <Button look="truco" size="lg" className="px-3" disabled={chosen.length === 0} onClick={() => setAsking(true)}>
              {chosen.length === 0 ? 'Apagar' : `Apagar ${plural(chosen.length, 'partida', 'partidas')}`}
            </Button>
          </div>
          <p role="status" className="sr-only">
            {plural(chosen.length, 'partida marcada', 'partidas marcadas')}
          </p>
        </div>
      )}
      <EraseSheet
        open={asking}
        onOpenChange={setAsking}
        groupId={groupId}
        ids={chosen}
        onErased={() => {
          leave()
          router.refresh()
        }}
      />
    </MarksContext>
  )
}

/** A linha de um resultado. Abre a partida ou, na hora de apagar, marca e desmarca. */
export function ResultTarget({ id, children }: { id: string; children: ReactNode }) {
  const marks = use(MarksContext)
  if (!marks) {
    return (
      <Link href={`/partida/${id}`} className="flex flex-col gap-2 rounded-2xl px-3 py-3.5 transition-colors hover:bg-ivory/5 sm:flex-row-reverse sm:items-stretch sm:gap-5 sm:py-3">
        {children}
      </Link>
    )
  }
  return (
    <label className="relative flex cursor-pointer items-center gap-3.5 rounded-2xl px-3 py-3.5 transition-colors hover:bg-ivory/5 has-checked:bg-copas/14 has-focus-visible:outline-2 has-focus-visible:outline-canary sm:py-3">
      <input type="checkbox" checked={marks.has(id)} onChange={() => marks.toggle(id)} className="peer absolute inset-0 cursor-pointer appearance-none opacity-0" />
      <span
        className="grid size-6.5 shrink-0 animate-chegar place-items-center rounded-lg border-2 border-ivory/40 text-transparent transition-colors peer-checked:border-copas peer-checked:bg-copas peer-checked:text-ivory"
        aria-hidden="true"
      >
        <CheckIcon weight="bold" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row-reverse sm:items-stretch sm:gap-5">{children}</span>
    </label>
  )
}
