'use client'

import { useId, useState, type SubmitEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Notice } from '@/components/ui/feedback'
import { Field } from '@/components/ui/field'
import { Sheet, useFreshStart } from '@/components/ui/sheet'
import { errorHint, errorMessage } from '@/lib/errors'

/** Para o que não tem volta: só segue adiante com o nome do grupo digitado. */
export function ConfirmByName({
  name,
  open,
  onOpenChange,
  title,
  description,
  action,
  run,
}: {
  name: string
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  action: string
  /** Recebe o que foi digitado e devolve o erro do banco, se houver. */
  run: (typed: string) => Promise<unknown>
}) {
  const form = useId()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<{ name?: string; form?: string }>({})
  useFreshStart(open, () => {
    setTyped('')
    setBusy(false)
    setProblem({})
  })

  async function confirm(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setProblem({})
    const error = await run(typed)
    if (!error) return
    setBusy(false)
    setProblem({ [errorHint(error) === 'name_mismatch' ? 'name' : 'form']: errorMessage(error) })
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      footer={
        <>
          <Button look="pano" size="lg" onClick={() => onOpenChange(false)}>
            Manter
          </Button>
          <Button type="submit" form={form} look="truco" size="lg" loading={busy} disabled={!typed.trim()}>
            {action}
          </Button>
        </>
      }
    >
      <form id={form} onSubmit={confirm} noValidate>
        <Field
          label={`Para confirmar, digite ${name}`}
          autoComplete="off"
          autoCapitalize="off"
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value)
            setProblem({})
          }}
          error={problem.name}
        />
        {problem.form && <Notice>{problem.form}</Notice>}
      </form>
    </Sheet>
  )
}
