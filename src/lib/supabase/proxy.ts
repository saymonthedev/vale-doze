import { createServerClient } from '@supabase/ssr'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { PATIENT_SERVER } from './awake'

const PUBLIC_ONLY = ['/', '/login', '/cadastro']

function isPublic(pathname: string) {
  return PUBLIC_ONLY.includes(pathname) || pathname.startsWith('/convite/')
}

/** Renova a sessão e separa quem já entrou de quem não entrou. Quem autoriza os dados é o RLS. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      ...PATIENT_SERVER,
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value))
        },
      },
    },
  )

  // Nada entre criar o cliente e esta chamada: é ela que renova o token.
  const { data, error } = await supabase.auth.getClaims()
  // O servidor de contas não respondeu. Ninguém perdeu a sessão por isso: a página mostra a falha
  // e oferece tentar de novo, em vez de pedir a senha outra vez.
  if (isAuthRetryableFetchError(error)) return response

  const signedIn = Boolean(data?.claims)
  const { pathname, search } = request.nextUrl

  if (!signedIn && !isPublic(pathname)) {
    const login = request.nextUrl.clone()
    login.pathname = '/login'
    login.search = pathname === '/dashboard' ? '' : `?next=${encodeURIComponent(pathname + search)}`
    return redirectWithSession(login, response)
  }

  if (signedIn && PUBLIC_ONLY.includes(pathname)) {
    const home = request.nextUrl.clone()
    home.pathname = '/dashboard'
    home.search = ''
    return redirectWithSession(home, response)
  }

  return response
}

function redirectWithSession(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url)
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
  return redirect
}
