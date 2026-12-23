import { PageFrame } from '@/components/app/page'
import { Stray } from '@/components/app/stray'
import { ButtonLink } from '@/components/ui/button'

export default function MatchNotFound() {
  return (
    <PageFrame className="grid min-h-dvh content-center py-8">
      <Stray
        mark="?"
        title="Não achamos essa partida"
        action={
          <ButtonLink href="/dashboard" size="lg">
            Ir para o início
          </ButtonLink>
        }
      >
        Só quem está no grupo pode assistir. Se te mandaram o link, peça também o convite do grupo.
      </Stray>
    </PageFrame>
  )
}
