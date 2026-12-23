import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { io } from 'next/cache'
import { cookies } from 'next/headers'
import { cache } from 'react'
import type { Database } from './database.types'
import { PATIENT_SERVER } from './awake'

/** Cliente do servidor, um por requisição, com a sessão de quem está navegando. */
export const createClient = cache(async () => {
  const cookieStore = await cookies()
  // A biblioteca consulta o relógio para saber se a sessão venceu: só faz sentido na requisição.
  await io()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      ...PATIENT_SERVER,
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
          } catch {
            // Server Components não gravam cookies. O proxy renova a sessão.
          }
        },
      },
    },
  )
})
