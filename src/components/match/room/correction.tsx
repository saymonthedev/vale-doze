'use client'

import { useState, type SubmitEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { Field } from '@/components/ui/field'
import { Segmented } from '@/components/ui/segmented'
import { Sheet } from '@/components/ui/sheet'
import { errorMessage } from '@/lib/errors'
import type { RoomStore } from '@/lib/match/room-store'
import { createClient } from '@/lib/supabase/client'
import type { Match, RoomUpdate, Side } from '@/lib/types'
import type { Table } from './seats'
import { ScoreStepper } from './sheets'

type Mode = 'score' | 'reopen' | 'void'

const EXPLAIN: Record<Mode, string> = {
  score: 'Muda o placar final. O ranking e as estatísticas se ajustam na hora.',
  reopen: 'Volta para antes do último ponto e continua valendo. Quem marcava segue marcando.',
  void: 'A partida deixa de contar para o ranking. Ela some do histórico, mas o registro fica guardado.',
}

/** A única porta para mexer em partida encerrada: só admin, com motivo, tudo registrado. */
export function CorrectionSheet({ open, onOpenChange, match, table, store }: { open: boolean; onOpenChange: (open: boolean) => void; match: Match; table: Table; store: RoomStore }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Corrigir resultado">
      <CorrectionForm match={match} table={table} store={store} onDone={() => onOpenChange(false)} />
    </Sheet>
  )
}

function CorrectionForm({ match, table, store, onDone }: { match: Match; table: Table; store: RoomStore; onDone: () => void }) {
  const [mode, setMode] = useState<Mode>('score')
  const [winner, setWinner] = useState<Side>(match.winner ?? 'A')
  const [loser, setLoser] = useState(match.winner === 'A' ? match.score_b : match.score_a)
  const [reason, setReason] = useState('')
  const [failure, setFailure] = useState<{ reason?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (reason.trim().length < 3) {
      setFailure({ reason: 'Conte o motivo. Ele fica no histórico.' })
      return
    }
    setBusy(true)
    setFailure({})
    const { data, error } = await createClient().rpc('correct_match', {
      p_match_id: match.id,
      p_mode: mode,
      p_reason: reason.trim(),
      ...(mode === 'score' ? { p_score_a: winner === 'A' ? 12 : loser, p_score_b: winner === 'B' ? 12 : loser } : {}),
    })
    setBusy(false)
    if (error) {
      setFailure({ form: errorMessage(error) })
      return
    }
    store.absorb(data as unknown as RoomUpdate)
    toast.success(mode === 'score' ? 'Resultado corrigido.' : mode === 'reopen' ? 'Partida reaberta.' : 'Partida anulada.')
    onDone()
  }

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-5 pb-1">
      <Segmented
        label="O que corrigir"
        value={mode}
        onChange={(next) => {
          setMode(next)
          setFailure({})
        }}
        options={[
          { value: 'score', label: 'Placar' },
          { value: 'reopen', label: 'Reabrir' },
          { value: 'void', label: 'Anular' },
        ]}
      />
      <p className="text-[0.95rem] text-fog">{EXPLAIN[mode]}</p>
      {mode === 'score' && (
        <div className="flex flex-col gap-2.5">
          <p className="type-label" aria-hidden="true">
            Quem venceu?
          </p>
          <Segmented
            label="Quem venceu"
            value={winner}
            onChange={setWinner}
            options={[
              { value: 'A', label: table.duo('A') },
              { value: 'B', label: table.duo('B') },
            ]}
          />
          <div className="mt-2.5">
            <ScoreStepper label={`Quantos pontos fizeram ${table.duo(winner === 'A' ? 'B' : 'A')}?`} value={loser} max={11} onChange={setLoser} />
          </div>
        </div>
      )}
      <Field
        label="Motivo"
        maxLength={200}
        autoComplete="off"
        value={reason}
        onChange={(event) => {
          setReason(event.target.value)
          setFailure({})
        }}
        error={failure.reason}
        hint="Todo mundo do grupo vê."
      />
      {failure.form && <Notice>{failure.form}</Notice>}
      <Button type="submit" size="lg" look={mode === 'void' ? 'truco' : 'carta'} loading={busy}>
        {mode === 'score' ? 'Salvar resultado' : mode === 'reopen' ? 'Reabrir partida' : 'Anular partida'}
      </Button>
    </form>
  )
}
