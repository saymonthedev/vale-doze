import type { Page } from '@playwright/test'
import { Table } from '../backend/helpers'
import { expect, groupOf, test } from './support'

/** Rola até o fim e diz quantos pixels do conteúdo ficaram atrás da barra de baixo. */
const covered = (page: Page) =>
  page.evaluate(() => {
    const shown = (node: Element) => node.getClientRects().length > 0
    scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
    const main = [...document.querySelectorAll('main')].find(shown)!
    const bar = [...document.querySelectorAll('nav')].find((node) => shown(node) && getComputedStyle(node).position === 'fixed')!
    return Math.max(0, Math.round(main.getBoundingClientRect().bottom - bar.getBoundingClientRect().top))
  })

test('o fim do ranking não fica atrás da barra, nem depois de passar por "Nova partida"', async ({ phone }) => {
  const { players, group } = await groupOf(4, 'Fim da Tela')
  await (await Table.open(group, players)).finish('A', 7)
  const page = await phone(players[0], `/grupos/${group.slug}/dashboard`)
  const bar = page.getByRole('navigation', { name: 'Principal' }).filter({ visible: true })
  const end = page.getByRole('heading', { name: 'Últimos resultados' })
  await expect(end).toBeVisible()
  expect(await covered(page)).toBe(0)

  await bar.getByRole('link', { name: 'Nova partida' }).click()
  await expect(page.getByRole('group', { name: 'Quem vai jogar' })).toBeVisible()
  await expect(bar).toHaveCount(0)
  await page.goBack()
  await expect(end).toBeVisible()
  expect(await covered(page)).toBe(0)

  await bar.getByRole('link', { name: 'Perfil' }).click()
  await expect(page.getByRole('heading', { name: 'Mais estatísticas' })).toBeVisible()
  expect(await covered(page)).toBe(0)
})

test('rolar por cima dos gráficos não abre balão; um toque abre, e rolar de novo fecha', async ({ phone }) => {
  const { players, group } = await groupOf(4, 'Dedo')
  for (const winner of ['A', 'B', 'A'] as const) await (await Table.open(group, players)).finish(winner, 6)
  const page = await phone(players[0], `/grupos/${group.slug}/dashboard`)
  const area = page.getByRole('group', { name: 'Percorrer as partidas com as setas' }).first()
  const reading = area.locator('xpath=..').getByText('Partida', { exact: false })
  await expect(area).toBeVisible()
  await area.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }))

  const screen = await page.context().newCDPSession(page)
  const box = (await area.boundingBox())!
  const finger = { x: box.x + box.width * 0.6, y: box.y + box.height / 2 }
  const before = await page.evaluate(() => scrollY)
  await screen.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] })
  for (let step = 1; step <= 10; step++) {
    await screen.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: finger.x + step * 0.4, y: finger.y - step * 18 }] })
    await expect(reading).toHaveCount(0, { timeout: 200 })
  }
  await screen.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before)
  await expect(reading).toHaveCount(0)

  await area.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await page.waitForTimeout(300)
  await area.tap()
  await expect(reading.first()).toBeVisible()
  await page.evaluate(() => scrollBy({ top: 80, behavior: 'instant' }))
  await expect(reading).toHaveCount(0)

  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})
