import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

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
  const { data } = await supabase.auth.getClaims()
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
