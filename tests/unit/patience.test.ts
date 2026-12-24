import { afterEach, describe, expect, it, vi } from 'vitest'
import { patientFetch } from '@/lib/supabase/patience'

const sent = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => new Response(`${input} ${init?.method}`))
vi.stubGlobal('fetch', sent)
afterEach(() => sent.mockClear())

const options = (init?: RequestInit) => {
  patientFetch('https://exemplo.invalid/', init)
  return sent.mock.lastCall![1]!
}

describe('pedidos do navegador', () => {
  it('apagar termina mesmo se a pessoa fechar o app', () => {
    expect(options({ method: 'DELETE', body: '{"prefixes":["groups/x/y.webp"]}' }).keepalive).toBe(true)
  })

  it('os outros não ficam vivos depois da tela: foto grande passaria do limite do navegador', () => {
    expect(options({ method: 'POST', body: new Blob(['foto']) }).keepalive).toBe(false)
    expect(options({ method: 'POST', body: '{}' }).keepalive).toBe(false)
    expect(options().keepalive).toBe(false)
  })

  it('todo pedido tem hora para desistir', () => {
    expect(options().signal).toBeInstanceOf(AbortSignal)
    const own = new AbortController().signal
    expect(options({ signal: own }).signal).toBe(own)
  })
})
