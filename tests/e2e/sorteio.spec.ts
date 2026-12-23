import { expect, expectScore, groupOf, test } from './support'

test('qualquer pessoa do grupo começa uma partida, com as duplas que saírem no sorteio', async ({ phone }) => {
  const { players, group } = await groupOf(5, 'Sorteio')
  // Quem monta a mesa não lidera o grupo.
  const page = await phone(players[1], `/grupos/${group.slug}`)
  await page.getByRole('navigation', { name: 'Principal' }).filter({ visible: true }).getByRole('link', { name: 'Nova partida' }).click()
  await expect(page.getByRole('group', { name: 'Quem vai jogar' })).toBeVisible()

  const pick = (person: string) => page.getByRole('button', { name: new RegExp(`^${person}( |$)`) }).click()
  await pick('Zeca')
  await pick('Tião')
  await expect(page.getByRole('button', { name: 'Falta 1 pessoa' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Sortear duplas' })).toHaveCount(0)
  await pick('Paula')

  // O acaso, aqui, é combinado: primeiro sai a mesma dupla, depois Neide troca Zeca por Paula.
  const start = page.getByRole('button', { name: 'Começar partida' })
  await page.evaluate(() => (Math.random = () => 0.5))
  await page.getByRole('button', { name: 'Sortear duplas' }).click()
  await expect(start).toBeDisabled()
  await expect(page.getByText('Deu as mesmas duplas: Neide e Zeca contra Tião e Paula.')).toBeAttached()
  await page.evaluate(() => (Math.random = () => 0.999))
  await page.getByRole('button', { name: 'Sortear de novo' }).click()
  await expect(page.getByText('Duplas sorteadas: Neide e Paula contra Tião e Zeca.')).toBeAttached()

  await start.click()
  await page.waitForURL(/\/partida\//)
  await expectScore(page, ['Neide e Paula', 0], ['Tião e Zeca', 0])
  // Quem começou é quem marca.
  await expect(page.getByRole('group', { name: 'Quanto vale esta mão' })).toBeVisible()
})
