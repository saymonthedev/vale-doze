import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { AuthCard } from '@/components/auth/auth-card'
import { LoginForm } from '@/components/auth/login-form'
import { safeNext } from '@/lib/site'

export const metadata: Metadata = { title: 'Entrar' }

export default function LoginPage({ searchParams }: PageProps<'/login'>) {
  return (
    <AuthCard
      suit="espadas"
      rank="3"
      title="Puxa a cadeira"
      subtitle="Entre com o seu login e a sua senha."
      footer={
        <Suspense fallback={<SignupLink />}>
          <SignupLink searchParams={searchParams} />
        </Suspense>
      }
    >
      <LoginForm />
    </AuthCard>
  )
}

async function SignupLink({ searchParams }: Partial<Pick<PageProps<'/login'>, 'searchParams'>>) {
  const next = safeNext((await searchParams)?.next)
  return (
    <>
      Ainda não tem conta?{' '}
      <Link href={next === '/dashboard' ? '/cadastro' : `/cadastro?next=${encodeURIComponent(next)}`} className="type-label text-ivory underline decoration-ivory/40 underline-offset-4 hover:decoration-ivory">
        Criar agora
      </Link>
    </>
  )
}
