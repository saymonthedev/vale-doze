import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AvatarSection } from '@/components/account/avatar-section'
import { IdentityForm } from '@/components/account/identity-form'
import { PasswordForm } from '@/components/account/password-form'
import { SignOutButton } from '@/components/account/sign-out'
import { PageFrame, PageTitle, Section } from '@/components/app/page'
import { LoadingNote, Skeleton } from '@/components/ui/feedback'
import { getViewer } from '@/lib/data/viewer'

export const metadata: Metadata = { title: 'Conta' }

export default function AccountPage() {
  return (
    <PageFrame narrow>
      <PageTitle>Conta</PageTitle>
      <Suspense fallback={<AccountSkeleton />}>
        <Content />
      </Suspense>
    </PageFrame>
  )
}

async function Content() {
  const viewer = await getViewer()
  return (
    <>
      <Section title="Seu truqueiro">
        <AvatarSection viewer={viewer} />
      </Section>
      <Section title="Como te chamam">
        <IdentityForm key={`${viewer.display_name}@${viewer.tag}`} viewer={viewer} />
      </Section>
      <Section title="Login e senha">
        <PasswordForm login={viewer.login} />
      </Section>
      <div className="mt-10 border-t border-ivory/12 pt-7">
        <SignOutButton />
      </div>
    </>
  )
}

function AccountSkeleton() {
  return (
    <>
      <LoadingNote />
      <div className="flex items-center gap-6">
        <Skeleton className="aspect-[5/7] w-32 sm:w-36" />
        <div className="grid flex-1 gap-3">
          <Skeleton className="h-5 w-full max-w-60" />
          <Skeleton className="h-11 w-36" />
        </div>
      </div>
      <Skeleton className="mt-10 h-13" />
      <Skeleton className="mt-9 h-13" />
      <Skeleton className="mt-12 h-20" />
    </>
  )
}
