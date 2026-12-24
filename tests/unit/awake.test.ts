import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { PATIENT_SERVER } from '@/lib/supabase/awake'

vi.mock('server-only', () => ({}))

/** Um banco de mentira que derruba a conexão, sem responder ou no meio da resposta, nas primeiras vezes. */
let server: Server
let base = ''
let asked = 0
let falls = 0
let halfway = false

beforeAll(async () => {
  server = createServer((request, response) => {
    asked++
    request.resume()
    if (asked > falls) return response.end('{"ok":true}')
    if (!halfway) return request.socket.destroy()
    response.writeHead(200, { 'content-length': 11 })
    response.write('{"ok"', () => request.socket.destroy())
  }).listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => server.close())
beforeEach(() => {
  asked = 0
  falls = 0
  halfway = false
})

const ask = (init?: RequestInit) => PATIENT_SERVER.global.fetch(`${base}/rest/v1/rpc/group_dashboard`, { method: 'POST', body: '{}', ...init })

describe('pedidos do servidor ao banco', () => {
  it('resposta normal não se repete', async () => {
    expect(await (await ask()).json()).toEqual({ ok: true })
    expect(asked).toBe(1)
  })

  it('conexão que cai é tentada de novo, sem ninguém ver a falha', async () => {
    falls = 2
    expect(await (await ask()).json()).toEqual({ ok: true })
    expect(asked).toBe(3)
  })

  it('resposta cortada no meio também', async () => {
    falls = 1
    halfway = true
    expect(await (await ask()).json()).toEqual({ ok: true })
    expect(asked).toBe(2)
  })

  it('banco fora do ar: desiste na terceira e avisa', async () => {
    falls = Infinity
    await expect(ask()).rejects.toThrow('fetch failed')
    expect(asked).toBe(3)
  })

  it('quem desistiu não insiste', async () => {
    const own = new AbortController()
    own.abort()
    await expect(ask({ signal: own.signal })).rejects.toThrow()
    expect(asked).toBe(0)
  })
})
