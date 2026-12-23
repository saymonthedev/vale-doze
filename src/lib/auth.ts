// O cadastro pede só login e senha. O Supabase Auth trabalha com e-mail, então cada login
// vira um endereço interno, em um domínio reservado que nunca recebe mensagens.
const LOGIN_DOMAIN = 'jogadores.valedoze.invalid'

export const LOGIN_PATTERN = /^[a-z0-9_]{3,20}$/
export const PASSWORD_MIN = 8

export function normalizeHandle(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^@/, '')
    .replace(/[\s.-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 20)
}

export function loginToEmail(login: string) {
  return `${login}@${LOGIN_DOMAIN}`
}

export function emailToLogin(email: string | undefined) {
  return email?.split('@')[0] ?? ''
}
