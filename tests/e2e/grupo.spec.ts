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

test('só o líder mexe nas configurações, e para sair ele passa a liderança', async ({ phone }) => {
  const { players, group } = await groupOf(3, 'Mesa Quatro')
  const members = `/grupos/${group.slug}/membros`
  const [leader, other] = await Promise.all([phone(players[0], members), phone(players[1], members)])

  await expect(other.getByText('Só Zeca, que lidera o grupo, muda as configurações.')).toBeVisible()
  await expect(other.getByRole('button', { name: 'Configurações' })).toHaveCount(0)
  await expect(other.getByRole('button', { name: /^Opções de/ })).toHaveCount(0)
  await expect(other.getByRole('button', { name: /^Copiar o código/ })).toBeVisible()

  await leader.getByRole('button', { name: 'Configurações' }).click()
  await leader.getByLabel('Nome do grupo').fill('Mesa Cinco')
  await leader.getByRole('button', { name: 'Salvar' }).click()
  await expect(leader.getByText('Grupo atualizado.')).toBeVisible()
  await expect(other.getByRole('heading', { name: 'Mesa Cinco' })).toBeVisible()

  await leader.getByRole('button', { name: 'Sair do grupo' }).click()
  await expect(leader.getByRole('dialog', { name: 'Quem fica no seu lugar?' })).toBeVisible()
  await expect(leader.getByRole('button', { name: 'Passar e sair' })).toBeDisabled()
  await leader.getByRole('radio', { name: /Neide/ }).check()
  await leader.getByRole('button', { name: 'Passar e sair' }).click()
  await leader.waitForURL('/grupos')
  await expect(leader.getByText('Você saiu de Mesa Cinco.')).toBeVisible()

  await other.getByRole('button', { name: 'Configurações' }).click()
  await other.getByRole('button', { name: 'Excluir grupo' }).click()
  await other.getByLabel('Para confirmar, digite Mesa Cinco').fill('Mesa Cinco')
  await other.getByRole('button', { name: 'Excluir', exact: true }).click()
  await other.waitForURL('/grupos')
  await other.goto(members)
  await expect(other.getByText('Não achamos por aqui')).toBeVisible()
})
