import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { Section } from '@/components/app/page'
import { DeleteGroupButton, EraseHistoryButton, GroupForm, PassLeadership } from '@/components/group/edit-group'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, LoadingNote, Skeleton } from '@/components/ui/feedback'
import { countResults, getGroup } from '@/lib/data/groups'
import { getViewer } from '@/lib/data/viewer'
import { plural } from '@/lib/format'
import { isLeader } from '@/lib/types'

export const metadata: Metadata = { title: 'Editar grupo' }

/** A aba de quem lidera. Para o resto do grupo ela nem aparece, e o banco recusa qualquer mudança. */
export default function EditGroupPage({ params }: PageProps<'/grupos/[slug]/editar'>) {
  return (
    <Suspense fallback={<EditSkeleton />}>
      <Content params={params} />
    </Suspense>
  )
}

async function Content({ params }: Pick<PageProps<'/grupos/[slug]/editar'>, 'params'>) {
  const { slug } = await params
  const [viewer, group] = await Promise.all([getViewer(), getGroup(slug)])
  if (!group) notFound()

  if (!isLeader(group.my_role)) {
    const leader = group.members.find((member) => member.role === 'owner')
    return (
      <EmptyState title="Só quem lidera edita o grupo" action={<ButtonLink href={`/grupos/${slug}`}>Voltar para o grupo</ButtonLink>}>
        {leader && `Aqui, quem lidera é ${leader.display_name}.`}
      </EmptyState>
    )
  }

  const alone = group.members.length === 1
  const results = await countResults(group.id)
  const inText = 'text-ivory underline decoration-ivory/40 underline-offset-4 hover:decoration-ivory'
  return (
    <div className="grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <Section title="Nome e foto" className="max-w-xl">
        <GroupForm key={`${group.name}|${group.avatar_path}`} group={group} />
      </Section>
      <div>
        <Section title="Liderança">
          <p className="mb-4 text-[0.95rem] text-fog">
            {alone ? (
              'Você lidera o grupo. Quando mais alguém entrar, dá para passar a liderança.'
            ) : (
              <>
                Você lidera o grupo. Para ter ajuda, torne alguém admin na aba{' '}
                <Link href={`/grupos/${slug}/membros`} className={inText}>
                  Membros
                </Link>
                .
              </>
            )}
          </p>
          <PassLeadership group={group} viewerId={viewer.id} />
        </Section>
        <Section title="Histórico">
          {results === 0 ? (
            <p className="text-[0.95rem] text-fog">Nenhuma partida encerrada por enquanto.</p>
          ) : (
            <>
              <p className="mb-4 text-[0.95rem] text-fog">
                {plural(results, 'partida encerrada', 'partidas encerradas')}. Para apagar só algumas, escolha na aba{' '}
                <Link href={`/grupos/${slug}/partidas`} className={inText}>
                  Histórico
                </Link>
                .
              </p>
              <EraseHistoryButton group={group} />
            </>
          )}
        </Section>
        <Section title="Excluir o grupo">
          <p className="mb-4 text-[0.95rem] text-fog">Partidas, estatísticas e ranking somem para todo mundo. Não dá para recuperar.</p>
          <DeleteGroupButton group={group} />
        </Section>
      </div>
    </div>
  )
}

function EditSkeleton() {
  return (
    <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <LoadingNote />
      <div className="grid max-w-xl content-start gap-5">
        <Skeleton className="h-8 w-40" />
        <div className="flex items-center gap-4">
          <Skeleton className="size-20 rounded-[28%]" />
          <Skeleton className="h-9 w-32" />
        </div>
        <Skeleton className="h-13" />
        <Skeleton className="h-13 sm:w-44" />
      </div>
      <Skeleton className="h-40" />
    </div>
  )
}
