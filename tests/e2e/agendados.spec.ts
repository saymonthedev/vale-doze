import { readFileSync } from 'node:fs'
import { expect, test } from './support'

type Scheduled = { path: string; requestMethod?: string }

test('os pedidos agendados no vercel.json chegam ao banco sem ninguém conectado', async ({ request }) => {
  const scheduled: Scheduled[] = Object.values(JSON.parse(readFileSync('vercel.json', 'utf8')).schedules)
  expect(scheduled).not.toHaveLength(0)
  for (const { path, requestMethod } of scheduled) {
    expect(requestMethod).toBe('GET')
    // A Vercel não segue desvios: mandar para o login contaria como feito, sem tocar no banco.
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status()).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(response.headers()['cache-control']).toContain('no-store')
  }
})
