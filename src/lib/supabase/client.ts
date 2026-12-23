import { createBrowserClient } from '@supabase/ssr'
import type { Database } from './database.types'
import { PATIENT } from './patience'

/** Cliente do navegador. A biblioteca reaproveita uma única instância. */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    PATIENT,
  )
}

export type Supabase = ReturnType<typeof createClient>
