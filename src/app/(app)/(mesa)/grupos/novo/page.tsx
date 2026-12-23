import type { Metadata } from 'next'
import { PageFrame, PageTitle } from '@/components/app/page'
import { NewGroup } from '@/components/group/new-group'

export const metadata: Metadata = { title: 'Criar grupo' }

export default function NewGroupPage() {
  return (
    <PageFrame narrow>
      <PageTitle back={{ href: '/grupos', label: 'Grupos' }} subtitle="Cada grupo tem o próprio ranking, histórico e estatísticas.">
        Criar grupo
      </PageTitle>
      <NewGroup />
    </PageFrame>
  )
}
