import { createClient } from '@/lib/supabase/server'

/**
 * O plano gratuito do Supabase pausa o banco que passa uma semana quase sem uso, e o aplicativo
 * para junto. O `vercel.json` chama este endereço algumas vezes por dia, e cada chamada faz uma
 * consulta de verdade no banco. Não precisa de conta e não mostra dado de ninguém.
 */
export async function GET() {
  const supabase = await createClient()
  const { error } = await supabase.rpc('login_available', { p_login: 'banco_ativo' })
  if (error) console.error('O banco não respondeu ao pedido agendado:', error.message)
  return Response.json({ ok: !error }, { status: error ? 503 : 200, headers: { 'Cache-Control': 'no-store' } })
}
