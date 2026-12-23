// Cadastro com login e senha.
//
// Roda com a chave secreta do projeto, que nunca chega ao navegador. O fluxo é:
//   1. valida o que foi digitado;
//   2. pede um bilhete ao banco, que confere se o login está livre e limita abusos;
//   3. cria a conta no Supabase Auth, que guarda apenas o hash da senha.
// Um gatilho no banco gasta o bilhete e cria o perfil na mesma transação da conta.
//
// Sem dependências: são duas chamadas HTTP, e assim a função inicia mais rápido.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
}

const LOGIN_PATTERN = /^[a-z0-9_]{3,20}$/

type ErrorCode =
  | 'invalid_request'
  | 'invalid_login'
  | 'weak_password'
  | 'login_taken'
  | 'rate_limited'
  | 'unavailable'

function reply(status: number, body: unknown) {
  return Response.json(body, { status, headers: CORS_HEADERS })
}

function fail(status: number, code: ErrorCode, message: string) {
  return reply(status, { error: { code, message } })
}

function readSecretKey() {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>
    const key = parsed.default ?? Object.values(parsed)[0]
    if (key) return key
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SECRET_KEY = readSecretKey()

async function callSupabase(path: string, body: unknown) {
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: SECRET_KEY,
      // Só a chave antiga, que é um JWT, vai também no Authorization.
      ...(SECRET_KEY.startsWith('sb_') ? {} : { authorization: `Bearer ${SECRET_KEY}` }),
    },
    body: JSON.stringify(body),
  })
  return { ok: response.ok, body: await response.json().catch(() => null) }
}

// O endereço de rede só serve para limitar abusos e nunca é guardado em claro.
async function hashedAddress(request: Request) {
  const address =
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    'desconhecido'
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${address}|${SECRET_KEY}`))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS })
  if (request.method !== 'POST') return fail(405, 'invalid_request', 'Use POST.')

  const input = await request.json().catch(() => null)
  if (!input || typeof input !== 'object') {
    return fail(400, 'invalid_request', 'Não deu para ler os dados do cadastro.')
  }

  const login = String(input.login ?? '').trim().replace(/^@/, '').toLowerCase()
  const password = typeof input.password === 'string' ? input.password : ''

  if (!LOGIN_PATTERN.test(login)) {
    return fail(400, 'invalid_login', 'Use de 3 a 20 letras sem acento, números ou _.')
  }
  if (password.length < 8) {
    return fail(400, 'weak_password', 'A senha precisa ter pelo menos 8 caracteres.')
  }
  // O bcrypt ignora o que passa de 72 bytes, então senhas maiores são recusadas.
  if (new TextEncoder().encode(password).length > 72) {
    return fail(400, 'weak_password', 'A senha pode ter no máximo 72 caracteres.')
  }
  if (password.toLowerCase() === login) {
    return fail(400, 'weak_password', 'A senha não pode ser igual ao login.')
  }

  const ticket = await callSupabase('/rest/v1/rpc/begin_signup', {
    p_login: login,
    p_ip_hash: await hashedAddress(request),
  })
  if (!ticket.ok) {
    if (ticket.body?.hint === 'login_taken') return fail(409, 'login_taken', 'Esse login já está em uso.')
    if (ticket.body?.hint === 'rate_limited') return fail(429, 'rate_limited', ticket.body.message)
    console.error('begin_signup', ticket.body)
    return fail(500, 'unavailable', 'Não foi possível criar a conta agora. Tente de novo.')
  }

  const user = await callSupabase('/auth/v1/admin/users', {
    email: `${login}@jogadores.valedoze.invalid`,
    password,
    email_confirm: true,
    user_metadata: { ticket: ticket.body },
  })
  if (!user.ok) {
    const code = user.body?.error_code ?? user.body?.code
    if (code === 'email_exists') return fail(409, 'login_taken', 'Esse login já está em uso.')
    if (code === 'weak_password') {
      return fail(400, 'weak_password', 'Essa senha é fácil de adivinhar. Escolha outra.')
    }
    console.error('admin/users', code, user.body?.msg ?? user.body?.message)
    return fail(500, 'unavailable', 'Não foi possível criar a conta agora. Tente de novo.')
  }

  return reply(201, { login })
})
