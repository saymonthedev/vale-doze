import 'server-only'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { Room } from '@/lib/types'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** A sala inteira. Nula quando não existe ou é de um grupo de que a pessoa não faz parte. */
export const getRoom = cache(async (id: string): Promise<Room | null> => {
  if (!UUID.test(id)) return null
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_match', { p_match_id: id })
  if (error) throw error
  return data as unknown as Room | null
})
