import { newPlayer, randomLogin } from '../backend/helpers'
import { PASSWORD, expect, people, test } from './support'

test('cria a conta com login e senha, monta o truqueiro, sai e volta', async ({ phone }) => {
  const login = randomLogin('novo')
  const tag = randomLogin('zeca')
  const page = await phone(null, '/')

  await page.getByRole('link', { name: 'Criar conta grátis' }).click()
  await page.getByLabel('Login').fill(login)
  await expect(page.getByText(`${login} está livre.`)).toBeVisible()
  await page.getByLabel('Senha', { exact: true }).fill('curta')
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByText('pelo menos 8 caracteres').first()).toBeVisible()
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Criar conta' }).click()

  await page.waitForURL('/boas-vindas')
  await expect(page.getByRole('heading', { name: 'Monte seu truqueiro' })).toBeVisible()
  await page.getByRole('button', { name: 'Sortear' }).click()
  await page.getByRole('tab', { name: 'Chapéu' }).click()
  await page.getByRole('radio').nth(1).press('Space')
  await page.getByRole('button', { name: 'Ficou bom' }).click()
  await page.getByLabel('Apelido').fill('Zeca do Truco')
  await page.getByLabel('Nome de usuário').fill(tag)
  await page.getByRole('button', { name: 'Pronto, vamos jogar' }).click()
  await page.waitForURL('/dashboard')

  await page.getByRole('link', { name: 'Perfil' }).click()
  await expect(page.getByRole('heading', { name: 'Zeca do Truco' })).toBeVisible()
  await expect(page.getByRole('main').getByText(`@${tag}`)).toBeVisible()

  await page.getByRole('link', { name: 'Conta' }).click()
  await expect(page.getByText(login, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sair da conta' }).click()
  await page.waitForURL('/login')
  await page.goto('/grupos')
  await page.waitForURL('/login?next=%2Fgrupos')

  await page.getByLabel('Login').fill(login)
  await page.getByLabel('Senha', { exact: true }).fill('senha-errada')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('alert').or(page.getByText(/não confere/))).toBeVisible()
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.waitForURL('/grupos')
})

test('em internet lenta, o que foi digitado cedo não se perde nem vai parar no endereço', async ({ phone }) => {
  const [player] = await people(1)
  const page = await phone(null, 'about:blank')
  await page.route('**/_next/static/chunks/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    await route.continue()
  })
  await page.goto('/login?next=%2Fgrupos', { waitUntil: 'commit' })
  await page.getByLabel('Login').fill(player.login)
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD)
  // A página ainda não acordou: o envio espera por ela.
  await page.getByRole('button', { name: 'Entrar' }).click()
  expect(page.url()).not.toContain(PASSWORD)
  await page.waitForURL('/grupos')

  const visitor = await phone(null, 'about:blank')
  await visitor.route('**/_next/static/chunks/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    await route.continue()
  })
  await visitor.goto('/cadastro', { waitUntil: 'commit' })
  await visitor.getByLabel('Login').fill(player.login)
  await expect(visitor.getByText('Esse login já está em uso.')).toBeVisible()
  await expect(visitor.getByLabel('Login')).toHaveValue(player.login)
})

test('se a resposta do cadastro se perde, tentar de novo entra na conta que já foi criada', async ({ phone }) => {
  const login = randomLogin('sinal')
  const page = await phone(null, '/cadastro')
  // O pedido chega e a conta nasce, mas a internet cai antes de a resposta voltar.
  await page.route('**/functions/v1/cadastro', async (route) => (await route.fetch(), await route.abort()), { times: 1 })

  await page.getByLabel('Login').fill(login)
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD)
  // A conferência de login livre pode responder só agora, quando a conta já é desta pessoa.
  const checked = page.waitForResponse((response) => response.url().includes('login_available') && response.ok())
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByText('Sem conexão. Confira a internet e tente de novo.')).toBeVisible()
  await checked
  await expect(page.getByText('Esse login já está em uso.')).toHaveCount(0)

  await page.getByRole('button', { name: 'Criar conta' }).click()
  await page.waitForURL('/boas-vindas')
  await expect(page.getByRole('heading', { name: 'Monte seu truqueiro' })).toBeVisible()
})

test('login e nome de usuário são de uma pessoa só', async ({ phone }) => {
  const [first, second] = await people(2)

  const visitor = await phone(null, '/cadastro')
  await visitor.getByLabel('Login').fill(first.login)
  await expect(visitor.getByText('Esse login já está em uso.')).toBeVisible()
  await visitor.getByLabel('Senha', { exact: true }).fill(PASSWORD)
  await visitor.getByRole('button', { name: 'Criar conta' }).click()
  await expect(visitor).toHaveURL('/cadastro')
  await expect(visitor.getByText('Esse login já está em uso.')).toBeVisible()

  const page = await phone(second, '/conta')
  await page.getByLabel('Nome de usuário').fill(first.login)
  await page.getByRole('button', { name: 'Salvar nome' }).click()
  await expect(page.getByText(/já (é|está)/)).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Nome de usuário')).toHaveValue(second.login)
})

test('troca a senha só com a senha atual', async ({ phone }) => {
  const player = await newPlayer('Neide')
  const page = await phone(player, '/conta')
  await page.getByRole('button', { name: 'Trocar senha' }).click()
  await page.getByLabel('Senha atual').fill('nao-e-essa')
  await page.getByLabel('Senha nova').fill('outra-senha-boa')
  await page.getByRole('button', { name: 'Trocar senha' }).click()
  await expect(page.getByText('A senha atual não confere.')).toBeVisible()
  await page.getByLabel('Senha atual').fill(PASSWORD)
  await page.getByRole('button', { name: 'Trocar senha' }).click()
  await expect(page.getByText('Senha trocada. Guarde bem a nova.')).toBeVisible()

  const other = await phone(null, '/login')
  await other.getByLabel('Login').fill(player.login)
  await other.getByLabel('Senha', { exact: true }).fill(PASSWORD)
  await other.getByRole('button', { name: 'Entrar' }).click()
  await expect(other.getByText(/não confere/)).toBeVisible()
  await other.getByLabel('Senha', { exact: true }).fill('outra-senha-boa')
  await other.getByRole('button', { name: 'Entrar' }).click()
  await other.waitForURL('/dashboard')
})

test('muda o visual e todo mundo vê', async ({ phone }) => {
  const [player] = await people(1)
  const page = await phone(player, '/conta')
  const portrait = page.getByRole('main').locator('section').first()
  const before = await portrait.innerHTML()
  await page.getByRole('button', { name: 'Mudar o visual' }).click()
  await page.getByRole('tab', { name: 'Óculos' }).click()
  await page.getByRole('radio', { checked: false }).first().press('Space')
  await page.getByRole('button', { name: 'Salvar visual' }).click()
  await expect(page.getByText('Visual novo na mesa.')).toBeVisible()
  await expect.poll(() => portrait.innerHTML()).not.toBe(before)
})
