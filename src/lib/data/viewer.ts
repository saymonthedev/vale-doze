import 'server-only'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { emailToLogin } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Viewer } from '@/lib/types'

/** Quem está usando o aplicativo. O token é conferido; os dados vêm do banco. */
export const getViewer = cache(async (): Promise<Viewer> => {
  const supabase = await createClient()
  const { data, error: unreachable } = await supabase.auth.getClaims()
  if (isAuthRetryableFetchError(unreachable)) throw unreachable
  if (!data?.claims) redirect('/login')

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, tag, display_name, avatar, created_at')
    .eq('id', data.claims.sub)
    .maybeSingle()
  if (error) throw error
  // Conta apagada com a sessão ainda aberta no aparelho.
  if (!profile) redirect('/sair')

  return { ...profile, login: emailToLogin(data.claims.email) }
})
