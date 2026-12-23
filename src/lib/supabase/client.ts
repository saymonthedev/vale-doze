import { createBrowserClient } from '@supabase/ssr'
import type { Database } from './database.types'

/** Cliente do navegador. A biblioteca reaproveita uma única instância. */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  )
}

export type Supabase = ReturnType<typeof createClient>
