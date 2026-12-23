const configured = process.env.NEXT_PUBLIC_SITE_URL
const vercel = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL

/** Endereço público do aplicativo, sem barra no fim. */
export const siteUrl = (configured || (vercel ? `https://${vercel}` : 'http://localhost:3000')).replace(/\/+$/, '')

/** Aceita só caminhos do próprio aplicativo, para o ?next= não levar ninguém para fora. */
export function safeNext(next: string | string[] | null | undefined, fallback = '/dashboard') {
  if (typeof next !== 'string') return fallback
  if (!next.startsWith('/') || next.startsWith('//') || /[\\\u0000-\u001f]/.test(next)) return fallback
  return next
}
