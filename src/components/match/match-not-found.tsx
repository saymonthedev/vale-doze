import { Stray } from '@/components/app/stray'
import { ButtonLink } from '@/components/ui/button'

/** Apagada, de outro grupo ou com o endereço errado: para quem abre, a partida não existe. */
export function MatchNotFound() {
  return (
    <Stray
      mark="?"
      title="Não achamos essa partida"
      action={
        <ButtonLink href="/dashboard" size="lg">
          Ir para o início
        </ButtonLink>
      }
    >
      Quem lidera o grupo pode ter apagado. E só quem está no grupo pode ver: se te mandaram o link, peça também o convite.
    </Stray>
  )
}
