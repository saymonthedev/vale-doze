import { test as base, expect, type Page } from '@playwright/test'
import { createServerClient } from '@supabase/ssr'
import { PASSWORD, PUBLISHABLE_KEY, SUPABASE_URL, newGroup, newPlayer, type Group, type Player } from '../backend/helpers'

export { expect, PASSWORD }
export type { Group, Player }

export const NAMES = ['Zeca', 'Neide', 'Tião', 'Paula', 'Chico', 'Bruno', 'Cida', 'Marcão']

/** Contas prontas, com nomes fáceis de achar na tela. */
export async function people(count: number): Promise<Player[]> {
  return Promise.all(NAMES.slice(0, count).map((name) => newPlayer(name)))
}

export async function groupOf(count: number, name: string) {
  const players = await people(count)
  return { players, group: await newGroup(players, name) }
}

/** Os mesmos cookies que o aplicativo grava quando a pessoa entra. */
async function sessionCookies(player: Player) {
  const jar: { name: string; value: string; domain: string; path: string }[] = []
  const client = createServerClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => [],
      setAll: (list) => {
        for (const { name, value } of list) jar.push({ name, value, domain: 'localhost', path: '/' })
      },
    },
  })
  const { error } = await client.auth.signInWithPassword({ email: `${player.login}@jogadores.valedoze.invalid`, password: PASSWORD })
  if (error) throw error
  return jar.filter((cookie) => cookie.value)
}

type OpenPhone = (player: Player | null, path?: string) => Promise<Page>

/** Avisos do navegador que fazem parte do cenário: recusas do servidor e quedas de conexão. */
const EXPECTED = /Failed to load resource|ERR_INTERNET_DISCONNECTED|WebSocket connection to/

export const test = base.extend<{ phone: OpenPhone }>({
  /** Um celular para cada pessoa. No fim, nenhum pode ter tido erro de programa. */
  phone: async ({ browser }, provide) => {
    const opened: { close: () => Promise<void> }[] = []
    const problems: string[] = []
    await provide(async (player, path = '/dashboard') => {
      const context = await browser.newContext()
      opened.push(context)
      if (player) await context.addCookies(await sessionCookies(player))
      const page = await context.newPage()
      page.on('pageerror', (error) => problems.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error' && !EXPECTED.test(message.text())) problems.push(message.text())
      })
      await page.goto(path)
      return page
    })
    await Promise.all(opened.map((context) => context.close()))
    expect(problems).toEqual([])
  },
})

/** A carta do placar de uma dupla. Só para quem marca ela é um botão. */
export const scoreButton = (page: Page, duo: string) => page.getByRole('button', { name: new RegExp(`^${duo}: .*Tocar marca`) })

export async function expectScore(page: Page, ...scores: [duo: string, points: number][]) {
  for (const [duo, points] of scores) {
    await expect(page.getByLabel(new RegExp(`^${duo}: ${points} pontos?(\\.|$)`))).toBeVisible()
  }
}

/**
 * Monta e começa uma partida pela tela. Quem cria senta com o primeiro nome da lista contra
 * os outros dois, e é o pé: o mão é o segundo da lista.
 */
export async function startMatch(page: Page, creator: string, [partner, rival, otherRival]: string[], name?: string) {
  await expect(page.getByRole('group', { name: 'Quem vai jogar' })).toBeVisible()
  for (const person of [partner, rival, otherRival]) await page.getByRole('button', { name: new RegExp(`^${person}( |$)`) }).click()
  await page.getByRole('radio', { name: creator }).press('Space')
  await expect(page.getByText(`${rival}, à direita, é o mão e começa.`)).toBeVisible()
  if (name) await page.getByLabel('Nome da partida').fill(name)
  await page.getByRole('button', { name: 'Começar partida' }).click()
  await page.waitForURL(/\/partida\//)
  await expect(page.getByRole('group', { name: 'Quanto vale esta mão' })).toBeVisible()
}

/** Tempo para um toque deixar de ser continuação do outro. */
export const newHand = (page: Page) => page.waitForTimeout(2_100)
