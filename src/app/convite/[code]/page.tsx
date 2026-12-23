import type { Metadata } from 'next'
import Link from 'next/link'
import { cache, Suspense } from 'react'
import { Logo } from '@/components/brand/logo'
import { CardIndex } from '@/components/brand/playing-card'
import { JoinButton } from '@/components/group/join-button'
import { GroupAvatar } from '@/components/ui/avatar'
import { ButtonLink } from '@/components/ui/button'
import { LoadingNote } from '@/components/ui/feedback'
import { plural } from '@/lib/format'
import { createClient } from '@/lib/supabase/server'
import type { GroupSummary } from '@/lib/types'

type Invite = { code: string; group: GroupSummary; members: number; invited_by: string | null; already_member: boolean }

const getInvite = cache(async (code: string): Promise<{ invite: Invite | null; signedIn: boolean }> => {
  const supabase = await createClient()
  const [{ data, error }, { data: auth }] = await Promise.all([supabase.rpc('get_invite', { p_code: code }), supabase.auth.getClaims()])
  if (error) throw error
  return { invite: data as unknown as Invite | null, signedIn: Boolean(auth?.claims) }
})

// É o que o WhatsApp mostra embaixo do link.
export async function generateMetadata({ params }: PageProps<'/convite/[code]'>): Promise<Metadata> {
  const { invite } = await getInvite((await params).code)
  const title = invite ? `Entra no ${invite.group.name}` : 'Convite'
  const description = invite
    ? `${invite.invited_by ?? 'A turma'} te chamou para o grupo de truco. ${plural(invite.members, 'pessoa já está', 'pessoas já estão')} lá.`
    : 'Este convite não vale mais.'
  return { title, description, openGraph: { title, description }, robots: { index: false } }
}

export default function InvitePage({ params }: PageProps<'/convite/[code]'>) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:justify-center">
      <header>
        <Link href="/" className="block rounded-xl">
          <Logo />
          <span className="sr-only">, página inicial</span>
        </Link>
      </header>
      <main className="mt-8 w-full max-w-[24rem]">
        <div className="relative">
          <span className="absolute inset-0 origin-bottom-left rotate-[2.4deg] rounded-[20px] bg-ivory-300" aria-hidden="true" />
          <span className="absolute inset-0 origin-bottom-right rotate-[-1.8deg] rounded-[20px] bg-ivory-200" aria-hidden="true" />
          <div className="relative min-h-[25rem] animate-chegar rounded-[20px] bg-ivory px-6 py-9 text-center text-ink shadow-card">
            <CardIndex suit="copas" rank="4" className="absolute top-5 left-5 text-lg" />
            <CardIndex suit="copas" rank="4" className="absolute right-5 bottom-5 rotate-180 text-lg" />
            <Suspense fallback={<LoadingInvite />}>
              <Content params={params} />
            </Suspense>
          </div>
        </div>
      </main>
    </div>
  )
}

async function Content({ params }: Pick<PageProps<'/convite/[code]'>, 'params'>) {
  const { code } = await params
  const { invite, signedIn } = await getInvite(code)

  if (!invite) {
    return (
      <div className="flex min-h-[20.5rem] flex-col items-center justify-center px-4">
        <h1 className="type-display text-[2.4rem]">Esse convite não vale mais</h1>
        <p className="mt-3 text-ink-soft">O código pode ter sido trocado. Peça um novo para o grupo.</p>
        <ButtonLink href={signedIn ? '/grupos' : '/'} look="tinta" className="mt-7">
          {signedIn ? 'Ver meus grupos' : 'Conhecer o Vale Doze'}
        </ButtonLink>
      </div>
    )
  }

  const { group } = invite
  const here = encodeURIComponent(`/convite/${invite.code}`)
  return (
    <>
      <p className="mx-auto max-w-[24ch] text-ink-soft">{invite.invited_by ? `${invite.invited_by} te chamou para` : 'Te chamaram para'}</p>
      <GroupAvatar group={group} className="mt-5 size-28 shadow-[0_10px_24px_-10px_rgb(0_0_0/.5)]" />
      <h1 className="mx-auto mt-5 max-w-[15ch] type-display text-[2.7rem] break-words">{group.name}</h1>
      <p className="mt-2.5 text-ink-soft">{plural(invite.members, 'pessoa no grupo', 'pessoas no grupo')}</p>
      <div className="mx-auto mt-7 max-w-[17rem]">
        {invite.already_member ? (
          <>
            <ButtonLink href={`/grupos/${group.slug}`} look="tinta" size="lg" className="w-full">
              Abrir o grupo
            </ButtonLink>
            <p className="mt-3 text-[0.95rem] text-ink-soft">Você já faz parte.</p>
          </>
        ) : signedIn ? (
          <JoinButton code={invite.code} />
        ) : (
          <>
            <ButtonLink href={`/cadastro?next=${here}`} look="truco" size="lg" className="w-full">
              Criar conta e entrar
            </ButtonLink>
            <p className="mt-4 text-[0.95rem] text-ink-soft">
              Já tem conta?{' '}
              <Link href={`/login?next=${here}`} className="type-label text-ink underline underline-offset-4">
                Entrar
              </Link>
            </p>
          </>
        )}
      </div>
    </>
  )
}

function LoadingInvite() {
  return (
    <div className="flex flex-col items-center gap-5">
      <LoadingNote>Abrindo o convite</LoadingNote>
      <span className="h-5 w-40 animate-brilho rounded bg-ivory-200" />
      <span className="size-28 animate-brilho rounded-[28%] bg-ivory-200" />
      <span className="h-10 w-48 animate-brilho rounded bg-ivory-200" />
      <span className="mt-6 h-13 w-full max-w-[17rem] animate-brilho rounded-xl bg-ivory-200" />
    </div>
  )
}
