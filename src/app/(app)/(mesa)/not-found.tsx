import { PageFrame } from '@/components/app/page'
import { Stray } from '@/components/app/stray'
import { ButtonLink } from '@/components/ui/button'

/** Grupo ou jogador que não existe, ou que a pessoa não pode ver. */
export default function TableNotFound() {
  return (
    <PageFrame>
      <Stray
        mark="?"
        title="Não achamos por aqui"
        action={
          <ButtonLink href="/grupos" size="lg">
            Ver meus grupos
          </ButtonLink>
        }
      >
        O endereço pode estar errado, ou você não participa mais desse grupo. Só dá para ver grupos em que você está e quem joga com você.
      </Stray>
    </PageFrame>
  )
}
