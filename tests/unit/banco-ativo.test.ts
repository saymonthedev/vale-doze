import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { GET } from '@/app/api/banco-ativo/route'

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ io: async () => {} }))
vi.mock('next/headers', () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }) }))

/** Um Supabase de mentira, que responde como o banco no ar ou como o projeto pausado. */
let server: Server
let paused = false
const asked: string[] = []

beforeAll(async () => {
  server = createServer((request, response) => {
    let body = ''
    request.on('data', (part) => (body += part))
    request.on('end', () => {
      asked.push(`${request.headers.apikey} ${request.url} ${body}`)
      response.writeHead(paused ? 540 : 200, { 'content-type': 'application/json' })
      response.end(paused ? '{"message":"Project paused"}' : 'true')
    })
  }).listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', `http://127.0.0.1:${(server.address() as AddressInfo).port}`)
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'chave-publica')
})
afterAll(() => {
  vi.unstubAllEnvs()
  server.close()
})
afterEach(() => {
  paused = false
  asked.length = 0
  vi.restoreAllMocks()
})

describe('pedido que mantém o banco ativo', () => {
  it('cada chamada consulta o banco, sem guardar resposta', async () => {
    for (const time of [1, 2]) {
      const response = await GET()
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ ok: true })
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(asked).toHaveLength(time)
    }
    expect(asked[0]).toBe('chave-publica /rest/v1/rpc/login_available {"p_login":"banco_ativo"}')
  })

  it('banco pausado aparece como falha, e não como tudo certo', async () => {
    paused = true
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = await GET()
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ ok: false })
    expect(log).toHaveBeenCalledOnce()
  })
})
