import type { Page } from '@playwright/test'
import { newGroup, randomLogin } from '../backend/helpers'
import { PASSWORD, expect, groupOf, people, test } from './support'

test('cria o grupo, manda o convite e quem ainda não tinha conta cai direto nele', async ({ phone }) => {
  const [leader] = await people(1)
  const page = await phone(leader, '/grupos/novo')
  await page.getByLabel('Nome do grupo').fill('Truco da Firma')
  await page.getByRole('button', { name: 'Criar grupo' }).click()
  await page.waitForURL(/\/grupos\/truco-da-firma-/)
  await expect(page.getByText('Faltam 3 para o truco')).toBeVisible()
  await page.getByRole('link', { name: 'Convidar a turma' }).click()
  await expect(page.getByRole('heading', { name: '1 participante' })).toBeVisible()

  const code = (await page.getByRole('button', { name: /^Copiar o código/ }).textContent())!.trim()
  await page.getByRole('button', { name: /^Copiar o código/ }).click()
  await expect(page.getByText('Código copiado.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code)
  const whatsapp = await page.getByRole('link', { name: 'WhatsApp' }).getAttribute('href')
  const link = decodeURIComponent(whatsapp!).match(/http\S+\/convite\/\w+$/)![0]

  const login = randomLogin('conv')
  const guest = await phone(null, link)
  await expect(guest.getByRole('heading', { name: 'Truco da Firma' })).toBeVisible()
  await guest.getByRole('link', { name: 'Criar conta' }).click()
  await guest.getByLabel('Login').fill(login)
  await guest.getByLabel('Senha', { exact: true }).fill(PASSWORD)
  await guest.getByRole('button', { name: 'Criar conta' }).click()
  await guest.getByRole('button', { name: 'Ficou bom' }).click()
  await guest.getByLabel('Apelido').fill('Neide')
  await guest.getByRole('button', { name: 'Pronto, vamos jogar' }).click()
  await guest.getByRole('button', { name: 'Entrar no grupo' }).click()
  await guest.waitForURL(/\/grupos\/truco-da-firma-/)

  // Quem criou vê a pessoa chegar sem recarregar a página.
  await expect(page.getByRole('heading', { name: '2 participantes' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ver a carta de Neide' })).toBeVisible()
})

test('entra digitando o código, e código errado avisa', async ({ phone }) => {
  const [leader, other] = await people(2)
  const group = await newGroup([leader], 'Boteco do Zé')
  const page = await phone(other, '/grupos')
  const field = page.getByLabel('Código do convite')
  await field.fill('ZZZZ ZZZZ')
  await field.press('Enter')
  await expect(page.getByRole('heading', { name: 'Esse convite não vale mais' })).toBeVisible()
  await page.getByRole('link', { name: 'Ver meus grupos' }).click()
  await field.fill(group.code.toLowerCase())
  await field.press('Enter')
  await expect(page.getByText('Zeca te chamou para')).toBeVisible()
  await page.getByRole('button', { name: 'Entrar no grupo' }).click()
  await page.waitForURL(`/grupos/${group.slug}`)
  await expect(page.getByRole('heading', { name: 'Boteco do Zé' })).toBeVisible()
})

test('mostra quem está online, na hora', async ({ phone }) => {
  const { players, group } = await groupOf(2, 'Presença')
  const page = await phone(players[0], `/grupos/${group.slug}/membros`)
  const neide = page.getByRole('button', { name: 'Ver a carta de Neide' })
  await expect(neide.getByText('offline')).toBeVisible()
  const other = await phone(players[1])
  await expect(neide.getByText('online')).toBeVisible()
  await other.context().close()
  await expect(neide.getByText('offline')).toBeVisible({ timeout: 20_000 })
})

test('só quem lidera edita o grupo, na aba dele, e para sair passa a liderança', async ({ phone }) => {
  const { players, group } = await groupOf(3, 'Mesa Quatro')
  const base = `/grupos/${group.slug}`
  const [leader, other] = await Promise.all([phone(players[0], base), phone(players[1], `${base}/membros`)])
  const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Seções do grupo' }).getByRole('link', { name, exact: true })

  await expect(other.getByText('Só Zeca, que lidera o grupo, edita o nome e a foto.')).toBeVisible()
  await expect(tab(other, 'Editar grupo')).toHaveCount(0)
  await expect(other.getByRole('button', { name: /^Opções de/ })).toHaveCount(0)
  await expect(other.getByRole('button', { name: /^Copiar o código/ })).toBeVisible()
  const direct = await phone(players[2], `${base}/editar`)
  await expect(direct.getByText('Aqui, quem lidera é Zeca.')).toBeVisible()
  await expect(direct.getByLabel('Nome do grupo')).toHaveCount(0)

  await tab(leader, 'Editar grupo').click()
  await leader.getByLabel('Nome do grupo').fill('Mesa Cinco')
  await leader.getByRole('button', { name: 'Salvar' }).click()
  await expect(leader.getByText('Pronto, a turma já vê a mudança.')).toBeVisible()
  await expect(other.getByRole('heading', { name: 'Mesa Cinco' })).toBeVisible()

  // Passa a liderança e continua no grupo: a aba muda de mãos na hora.
  await leader.getByRole('button', { name: 'Passar a liderança' }).click()
  await leader.getByRole('radio', { name: /Neide/ }).check()
  await leader.getByRole('button', { name: 'Passar', exact: true }).click()
  await leader.waitForURL(`${base}/membros`)
  await expect(leader.getByText('Neide agora lidera o grupo.')).toBeVisible()
  await expect(tab(leader, 'Editar grupo')).toHaveCount(0)
  await expect(tab(other, 'Editar grupo')).toBeVisible()

  // Quem lidera só sai depois de escolher quem fica no lugar.
  await other.getByRole('button', { name: 'Sair do grupo' }).click()
  await expect(other.getByRole('dialog', { name: 'Quem fica no seu lugar?' })).toBeVisible()
  await expect(other.getByRole('button', { name: 'Passar e sair' })).toBeDisabled()
  await other.getByRole('radio', { name: /Zeca/ }).check()
  await other.getByRole('button', { name: 'Passar e sair' }).click()
  await other.waitForURL('/grupos')
  await expect(other.getByText('Você saiu de Mesa Cinco.')).toBeVisible()

  await tab(leader, 'Editar grupo').click()
  await leader.getByRole('button', { name: 'Excluir grupo' }).click()
  await leader.getByLabel('Para confirmar, digite Mesa Cinco').fill('Mesa Cinco')
  await leader.getByRole('button', { name: 'Excluir', exact: true }).click()
  await leader.waitForURL('/grupos')
  await leader.goto(base)
  await expect(leader.getByText('Não achamos por aqui')).toBeVisible()
})
