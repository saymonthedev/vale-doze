'use client'

import { ArrowLeftIcon } from '@phosphor-icons/react/dist/ssr'
import { useRouter } from 'next/navigation'

/** Volta para onde a pessoa estava. Quem chegou por um link direto vai para o início. */
export function BackButton() {
  const router = useRouter()
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push('/dashboard'))}
      className="-ml-1 mb-2 inline-flex h-11 items-center gap-2 rounded-lg pr-3 pl-1 type-label text-[0.95rem] text-fog transition-colors hover:text-ivory"
    >
      <ArrowLeftIcon weight="bold" className="text-lg" aria-hidden="true" />
      Voltar
    </button>
  )
}
