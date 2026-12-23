'use client'

import { SignOutIcon } from '@phosphor-icons/react/dist/ssr'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'

export function SignOutButton() {
  const [leaving, setLeaving] = useState(false)

  async function leave() {
    setLeaving(true)
    const supabase = createClient()
    // Apaga a luz de online antes de perder a sessão. Se falhar, ela se apaga sozinha logo depois.
    await supabase.rpc('go_offline').then(undefined, () => undefined)
    await supabase.auth.signOut({ scope: 'local' })
    // Página nova de verdade: nada da conta que saiu continua na memória do aparelho.
    window.location.replace('/login')
  }

  return (
    <Button look="perigo" size="lg" loading={leaving} icon={<SignOutIcon weight="bold" className="text-xl" />} onClick={() => void leave()} className="w-full sm:w-auto">
      Sair da conta
    </Button>
  )
}
