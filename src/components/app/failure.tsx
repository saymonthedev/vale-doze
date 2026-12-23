'use client'

import { useEffect, useTransition } from 'react'
import { Button, ButtonLink } from '@/components/ui/button'
import { Stray } from './stray'

/** O que os arquivos error.tsx mostram. Tentar de novo busca os dados outra vez. */
export function Failure({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const [trying, startTrying] = useTransition()

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <Stray
      mark="!"
      title="Essa página não abriu"
      action={
        <>
          <Button size="lg" loading={trying} onClick={() => startTrying(() => retry())}>
            Tentar de novo
          </Button>
          <ButtonLink href="/dashboard" look="pano" size="lg">
            Ir para o início
          </ButtonLink>
        </>
      }
    >
      Pode ter sido a internet ou o servidor. O que já foi marcado está guardado.
    </Stray>
  )
}
