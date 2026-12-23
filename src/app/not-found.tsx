import type { Metadata } from 'next'
import Link from 'next/link'
import { PageFrame } from '@/components/app/page'
import { Stray } from '@/components/app/stray'
import { Logo } from '@/components/brand/logo'
import { ButtonLink } from '@/components/ui/button'

export const metadata: Metadata = { title: 'Página não encontrada' }

export default function NotFound() {
  return (
    <PageFrame className="flex min-h-dvh flex-col pb-10">
      <Link href="/" className="w-fit rounded-xl">
        <Logo />
        <span className="sr-only">, página inicial</span>
      </Link>
      <div className="grid flex-1 content-center py-10">
        <Stray
          mark="?"
          title="Essa carta não está no baralho"
          action={
            <ButtonLink href="/" size="lg">
              Ir para o início
            </ButtonLink>
          }
        >
          O endereço está errado ou a página mudou de lugar.
        </Stray>
      </div>
    </PageFrame>
  )
}
