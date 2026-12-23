import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { AuthCard } from '@/components/auth/auth-card'
import { SignupForm } from '@/components/auth/signup-form'
import { safeNext } from '@/lib/site'

export const metadata: Metadata = { title: 'Criar conta' }

export default function SignupPage({ searchParams }: PageProps<'/cadastro'>) {
  return (
    <AuthCard
      suit="copas"
      rank="A"
      title="Entra no jogo"
      subtitle="Só login e senha. Depois você monta o seu truqueiro."
      footer={
        <Suspense fallback={<LoginLink />}>
          <LoginLink searchParams={searchParams} />
        </Suspense>
      }
    >
      <Suspense fallback={<SignupForm next="/dashboard" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  )
}

async function Form({ searchParams }: Pick<PageProps<'/cadastro'>, 'searchParams'>) {
  return <SignupForm next={safeNext((await searchParams).next)} />
}

async function LoginLink({ searchParams }: Partial<Pick<PageProps<'/cadastro'>, 'searchParams'>>) {
  const next = safeNext((await searchParams)?.next)
  return (
    <>
      Já tem conta?{' '}
      <Link href={next === '/dashboard' ? '/login' : `/login?next=${encodeURIComponent(next)}`} className="type-label text-ivory underline decoration-ivory/40 underline-offset-4 hover:decoration-ivory">
        Entrar
      </Link>
    </>
  )
}
