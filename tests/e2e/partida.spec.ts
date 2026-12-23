import { Table, call } from '../backend/helpers'
import { expect, expectScore, groupOf, newHand, scoreButton, startMatch, test } from './support'

test('quem cria marca, e os outros assistem ao vivo sem poder mexer', async ({ phone }) => {
  const { players, group } = await groupOf(5, 'Ao Vivo')
  const base = `/grupos/${group.slug}`
  // Um que vai jogar e um que só olha. Os outros dois nem estão online.
  const [playing, watching] = await Promise.all([phone(players[1], base), phone(players[4], base)])
  await expect(watching.getByText('Ninguém jogando agora')).toBeVisible()

  const scorer = await phone(players[0], `${base}/partidas/nova`)
  await startMatch(scorer, 'Zeca', ['Tião', 'Neide', 'Paula'], 'Final de sexta')

  for (const page of [playing, watching]) {
    await page.getByRole('link', { name: /Final de sexta/ }).click()
    await expect(page.getByText('está marcando. Você assiste ao vivo.')).toBeVisible()
    await expect(page.getByRole('button', { name: /Tocar marca|Desfazer|pediram|Tirar 1/ })).toHaveCount(0)
    await expect(page.getByRole('group', { name: 'Quanto vale esta mão' })).toHaveCount(0)
  }

  await scoreButton(scorer, 'Zeca e Tião').click()
  for (const page of [scorer, playing, watching]) await expectScore(page, ['Zeca e Tião', 1], ['Neide e Paula', 0])

  // A próxima mão já começou, e a vez de dar as cartas passou.
  await expect(scorer.getByText('Mão 2: Tião começa')).toBeVisible()
  await expect(scorer.getByRole('button', { name: 'Neide é o pé: dá as cartas. Mudar' })).toBeVisible()
  await expect(watching.getByText('Mão 2, valendo 1: Tião começa')).toBeVisible()

  // Era da outra dupla: um toque conserta, e a ordem não muda.
  await scorer.getByRole('button', { name: /^Era da outra dupla/ }).click()
  for (const page of [scorer, playing, watching]) await expectScore(page, ['Zeca e Tião', 0], ['Neide e Paula', 1])
  await expect(scorer.getByText('Mão 2: Tião começa')).toBeVisible()

  await scorer.getByRole('button', { name: 'Desfazer' }).click()
  await scorer.getByRole('button', { name: 'Desfazer' }).click()
  for (const page of [scorer, playing, watching]) await expectScore(page, ['Zeca e Tião', 0], ['Neide e Paula', 0])
})

test('seis toques seguidos são uma mão só, e dois toques são duas mãos', async ({ phone }) => {
  const { players, group } = await groupOf(4, 'Toques')
  const page = await phone(players[0], `/grupos/${group.slug}/partidas/nova`)
  await startMatch(page, 'Zeca', ['Tião', 'Neide', 'Paula'])

  for (let tap = 0; tap < 6; tap++) await scoreButton(page, 'Zeca e Tião').click()
  await expectScore(page, ['Zeca e Tião', 6], ['Neide e Paula', 0])
  await expect(page.getByText('Mão 2: Tião começa')).toBeVisible()
  await newHand(page)

  // Esqueceram de marcar uma: dois pontos são duas mãos, e o mão anda duas vezes.
  for (let tap = 0; tap < 2; tap++) await scoreButton(page, 'Neide e Paula').click()
  await expectScore(page, ['Zeca e Tião', 6], ['Neide e Paula', 2])
  await expect(page.getByText('Mão 4: Zeca começa')).toBeVisible()

  // Com calma entre um toque e outro, cada ponto é uma mão.
  await newHand(page)
  await scoreButton(page, 'Neide e Paula').click()
  await expect(page.getByText('Mão 5: Neide começa')).toBeVisible()
  await newHand(page)
  await scoreButton(page, 'Neide e Paula').click()
  await expect(page.getByText('Mão 6: Tião começa')).toBeVisible()

  await page.getByRole('button', { name: 'Histórico' }).click()
  const history = page.getByRole('dialog', { name: 'Histórico' })
  await expect(history.getByText(/^Mão 1,/)).toBeVisible()
  await expect(history.getByText(/^Mãos 2 e 3,/)).toBeVisible()
  await expect(history.getByText(/^Mão 5,/)).toBeVisible()

  // Qualquer mão pode ser corrigida depois, e o placar inteiro se refaz.
  await history.getByRole('button', { name: 'Corrigir mão 1' }).click()
  await page.getByRole('button', { name: '3 pontos' }).last().click()
  await page.getByRole('button', { name: 'Salvar correção' }).click()
  await expectScore(page, ['Zeca e Tião', 3], ['Neide e Paula', 4])
})

test('truco, seis, nove e doze: aceitam, aumentam ou correm', async ({ phone }) => {
  const { players, group } = await groupOf(5, 'Gritaria')
  const scorer = await phone(players[0], `/grupos/${group.slug}/partidas/nova`)
  await startMatch(scorer, 'Zeca', ['Tião', 'Neide', 'Paula'])
  const watching = await phone(players[4], new URL(scorer.url()).pathname)

  // Pediram e correram: vale o que já valia.
  await scorer.getByRole('button', { name: 'Zeca e Tião pediram truco' }).click()
  await expect(watching.getByText('Zeca e Tião pediram truco', { exact: true })).toBeVisible()
  await scorer.getByRole('button', { name: /^Correram/ }).click()
  await expectScore(watching, ['Zeca e Tião', 1], ['Neide e Paula', 0])

  // Truco, seis, e aceitaram: a mão vale 6 para quem ganhar.
  await newHand(scorer)
  await scorer.getByRole('button', { name: 'Neide e Paula pediram truco' }).click()
  await scorer.getByRole('button', { name: /^Pediram seis/ }).click()
  await expect(watching.getByText('Zeca e Tião pediram seis', { exact: true })).toBeVisible()
  await scorer.getByRole('button', { name: /^Aceitaram/ }).click()
  await scoreButton(scorer, 'Neide e Paula').click()
  await expectScore(watching, ['Zeca e Tião', 1], ['Neide e Paula', 6])

  // Truco aceito, seis aceito, nove e correram: leva os 6 que já valiam.
  await scorer.getByRole('button', { name: 'Zeca e Tião pediram truco' }).click()
  await scorer.getByRole('button', { name: /^Aceitaram/ }).click()
  await scorer.getByRole('button', { name: 'Neide e Paula pediram seis' }).click()
  await scorer.getByRole('button', { name: /^Aceitaram/ }).click()
  // Quem aumentou por último não pode aumentar de novo.
  await expect(scorer.getByRole('button', { name: 'Neide e Paula pediram nove' })).toBeDisabled()
  await scorer.getByRole('button', { name: 'Zeca e Tião pediram nove' }).click()
  await scorer.getByRole('button', { name: /^Correram/ }).click()
  await expectScore(watching, ['Zeca e Tião', 7], ['Neide e Paula', 6])
})

test('mão de onze, mão de ferro e o fim sozinho nos doze', async ({ phone }) => {
  const { players, group } = await groupOf(5, 'Decisão')
  const scorer = await phone(players[0], `/grupos/${group.slug}/partidas/nova`)
  await startMatch(scorer, 'Zeca', ['Tião', 'Neide', 'Paula'])
  const room = new URL(scorer.url()).pathname
  const watching = await phone(players[1], room)

  await scorer.getByRole('button', { name: 'Opções da partida' }).click()
  await scorer.getByRole('button', { name: /^Corrigir o placar todo/ }).click()
  for (let step = 0; step < 11; step++) await scorer.getByRole('group', { name: 'Zeca e Tião' }).getByRole('button', { name: 'Mais 1' }).click()
  for (let step = 0; step < 8; step++) await scorer.getByRole('group', { name: 'Neide e Paula' }).getByRole('button', { name: 'Mais 1' }).click()
  await scorer.getByRole('button', { name: 'Salvar placar' }).click()

  await expect(scorer.getByText('Zeca e Tião vão jogar?')).toBeVisible()
  await expect(watching.getByText('Zeca e Tião vão jogar ou correr?')).toBeVisible()
  await scorer.getByRole('button', { name: /^Vão jogar/ }).click()
  await expect(scorer.getByRole('button', { name: 'Zeca e Tião pediram truco' })).toBeDisabled()
  await scoreButton(scorer, 'Neide e Paula').click()
  await expectScore(watching, ['Zeca e Tião', 11], ['Neide e Paula', 11])
  await expect(watching.getByText('Mão de ferro')).toBeVisible()
  // Um segundo toque colado no primeiro é dedo, não ponto.
  await scoreButton(scorer, 'Neide e Paula').click()
  await expect(scorer.getByRole('dialog', { name: 'Doze! Fechar a partida?' })).toHaveCount(0)
  await newHand(scorer)

  // O ponto que encerra pergunta antes, porque depois só o líder ou um admin corrige.
  await scoreButton(scorer, 'Neide e Paula').click()
  await expect(scorer.getByRole('dialog', { name: 'Doze! Fechar a partida?' })).toBeVisible()
  await scorer.getByRole('button', { name: 'Ainda não' }).click()
  await expectScore(scorer, ['Neide e Paula', 11])
  await scoreButton(scorer, 'Neide e Paula').click()
  await scorer.getByRole('button', { name: 'Fechar partida' }).click()

  for (const page of [scorer, watching]) await expect(page.getByRole('dialog', { name: 'Doze!' })).toContainText('Neide e Paula')
  await expect(watching.getByText('Vocês levaram. Pode cantar.')).toBeVisible()
  await expect(scorer.getByText('levaram a partida.')).toBeVisible()
  await watching.getByRole('button', { name: 'Ver resumo' }).click()
  await expect(watching.getByText('Venceram', { exact: true }).filter({ visible: true })).toBeVisible()
  await expect(watching.getByRole('button', { name: /Tocar marca|Desfazer/ })).toHaveCount(0)
})

test('o resultado entra no ranking, no histórico e nos perfis, e só o líder corrige', async ({ phone }) => {
  const { players, group } = await groupOf(5, 'Ranking')
  const base = `/grupos/${group.slug}`
  // Quem cria não é o líder. O líder só está olhando o ranking.
  const ranking = await phone(players[0], `${base}/dashboard`)
  await expect(ranking.getByText(/Ainda não|primeira partida/).first()).toBeVisible()
  const scorer = await phone(players[1], `${base}/partidas/nova`)
  await startMatch(scorer, 'Neide', ['Paula', 'Tião', 'Chico'])
  const room = new URL(scorer.url()).pathname
  await scorer.getByRole('button', { name: '12 pontos' }).click()
  await scoreButton(scorer, 'Neide e Paula').click()
  await scorer.getByRole('button', { name: 'Fechar partida' }).click()
  await scorer.getByRole('button', { name: 'Ver resumo' }).click()
  await expect(scorer.getByRole('button', { name: 'Corrigir resultado' })).toHaveCount(0)

  // Sem recarregar: o ranking se refaz quando a partida acaba.
  await expect(ranking.getByRole('heading', { name: 'Ranking do Mais Pitoco' })).toBeVisible()
  await expect(ranking.getByText('Mais pitoco', { exact: true })).toBeVisible()
  await ranking.getByRole('navigation').getByRole('link', { name: 'Histórico', exact: true }).click()
  await expect(ranking.getByText('Marcou: Neide')).toBeVisible()

  // A correção exige motivo, muda as estatísticas e fica registrada.
  await ranking.goto(room)
  await ranking.getByRole('button', { name: 'Corrigir resultado' }).click()
  await ranking.getByRole('radio', { name: 'Tião e Chico' }).check()
  await ranking.getByRole('button', { name: 'Salvar resultado' }).click()
  await expect(ranking.getByText('Conte o motivo. Ele fica no histórico.')).toBeVisible()
  await ranking.getByLabel('Motivo').fill('Marcaram para a dupla errada')
  await ranking.getByRole('button', { name: 'Salvar resultado' }).click()
  await expect(ranking.getByText('Resultado corrigido.')).toBeVisible()
  await expect(ranking.getByText(/Marcaram para a dupla errada/)).toBeVisible()

  await ranking.goto(`/perfil/${players[2].login}`)
  await expect(ranking.getByText('1 vitória', { exact: true })).toBeVisible()
  await expect(ranking.getByText('0 derrotas', { exact: true })).toBeVisible()
})

test('duas partidas ao mesmo tempo, e quem já joga não pode ser chamado', async ({ phone }) => {
  const { players, group } = await groupOf(8, 'Oito na Mesa')
  const base = `/grupos/${group.slug}`
  const [first, second] = await Promise.all([phone(players[0], `${base}/partidas/nova`), phone(players[4], `${base}/partidas/nova`)])
  await expect(second.getByRole('button', { name: /^Neide$/ })).toBeVisible()
  await startMatch(first, 'Zeca', ['Tião', 'Neide', 'Paula'], 'Mesa um')

  // A tela de quem está montando a outra já sabe quem ficou ocupado.
  await expect(second.getByRole('button', { name: 'Neide jogando' })).toBeVisible()
  await second.getByRole('button', { name: 'Neide jogando' }).click()
  await expect(second.getByText('Neide já está jogando')).toBeVisible()
  await expect(second.getByText('1/4')).toBeVisible()
  await startMatch(second, 'Chico', ['Cida', 'Bruno', 'Marcão'], 'Mesa dois')

  await scoreButton(first, 'Zeca e Tião').click()
  for (let tap = 0; tap < 3; tap++) await scoreButton(second, 'Bruno e Marcão').click()

  const watching = await phone(players[1], base)
  await expect(watching.getByRole('heading', { name: '2 partidas ao vivo' })).toBeVisible()
  const card = (name: string) => watching.getByRole('link', { name: new RegExp(name) })
  await expect(card('Mesa um').getByLabel('Zeca e Tião: 1')).toBeVisible()
  await expect(card('Mesa dois').getByLabel('Bruno e Marcão: 3')).toBeVisible()
  await scoreButton(second, 'Chico e Cida').click()
  await expect(card('Mesa dois').getByLabel('Chico e Cida: 1')).toBeVisible()
  await expect(card('Mesa um').getByLabel('Zeca e Tião: 1')).toBeVisible()
})

test('ponto marcado enquanto a página ainda abre não se perde', async ({ phone }) => {
  const { players, group } = await groupOf(5, 'Página Lenta')
  const scorer = await phone(players[0], `/grupos/${group.slug}/partidas/nova`)
  await startMatch(scorer, 'Zeca', ['Tião', 'Neide', 'Paula'], 'Mesa um')

  // O placar chega com a página, mas o programa, que abre o canal ao vivo, atrasa.
  const watching = await phone(players[4], '/perfil')
  let release = () => {}
  const slow = new Promise<void>((resolve) => (release = resolve))
  await watching.route('**/_next/static/**/*.js*', async (route) => (await slow, await route.continue()))
  await watching.goto(`/grupos/${group.slug}`, { waitUntil: 'commit' })
  const card = watching.getByRole('link', { name: /Mesa um/ })
  await expect(card.getByLabel('Zeca e Tião: 0')).toBeVisible()

  const saved = scorer.waitForResponse((response) => response.url().includes('match_action') && response.ok())
  await scoreButton(scorer, 'Zeca e Tião').click()
  await saved
  await expect(card.getByLabel('Zeca e Tião: 0')).toBeVisible()
  release()
  await expect(card.getByLabel('Zeca e Tião: 1')).toBeVisible()
})

test('rede que bloqueia o tempo real: os placares do grupo andam assim mesmo', async ({ phone }) => {
  const { players, group } = await groupOf(5, 'Rede da Firma')
  const watching = await phone(players[4], '/perfil')
  await watching.routeWebSocket(/\/realtime\//, (socket) => socket.close())
  await watching.goto(`/grupos/${group.slug}`)
  await expect(watching.getByText('Ninguém jogando agora')).toBeVisible()

  const table = await Table.open(group, players.slice(0, 4), { name: 'Mesa um' })
  const card = watching.getByRole('link', { name: /Mesa um/ })
  await expect(card.getByLabel('Zeca e Tião: 0')).toBeVisible({ timeout: 15_000 })
  // Mais de um ponto, para passar das conferências que toda tela faz logo que abre.
  for (const points of [1, 2]) {
    await table.act('win_hand', 'A')
    await expect(card.getByLabel(`Zeca e Tião: ${points}`)).toBeVisible({ timeout: 15_000 })
  }
})

test('sem internet continua marcando, e o placar segue quando ela volta', async ({ phone }) => {
  const { players, group } = await groupOf(5, 'Sem Sinal')
  const scorer = await phone(players[0], `/grupos/${group.slug}/partidas/nova`)
  await startMatch(scorer, 'Zeca', ['Tião', 'Neide', 'Paula'])
  const watching = await phone(players[4], new URL(scorer.url()).pathname)
  await expectScore(watching, ['Zeca e Tião', 0])

  await scorer.context().setOffline(true)
  await scoreButton(scorer, 'Zeca e Tião').click()
  await newHand(scorer)
  await scoreButton(scorer, 'Neide e Paula').click()
  await expectScore(scorer, ['Zeca e Tião', 1], ['Neide e Paula', 1])
  await expect(scorer.getByText('Sem internet. Pode marcar: os pontos seguem quando voltar.')).toBeVisible()
  await expectScore(watching, ['Zeca e Tião', 0], ['Neide e Paula', 0])

  await scorer.context().setOffline(false)
  await expectScore(watching, ['Zeca e Tião', 1], ['Neide e Paula', 1])
  await expect(scorer.getByText(/^Sem internet/)).toHaveCount(0)
})

test('a partida continua se quem marca sair do ar, e outra pessoa da mesa assume', async ({ phone }) => {
  const { players, group } = await groupOf(6, 'Troca de Mão')
  const scorer = await phone(players[1], `/grupos/${group.slug}/partidas/nova`)
  await startMatch(scorer, 'Neide', ['Paula', 'Tião', 'Chico'])
  await scoreButton(scorer, 'Neide e Paula').click()
  const room = new URL(scorer.url()).pathname
  const [seated, visitor] = await Promise.all([phone(players[2], room), phone(players[5], room)])
  await expect(seated.getByText('está marcando. Você assiste ao vivo.')).toBeVisible()
  await expect(seated.getByRole('button', { name: 'Assumir' })).toHaveCount(0)

  // Só voltou para o grupo: continua dono do placar.
  await scorer.getByRole('link', { name: 'Voltar para Troca de Mão' }).click()
  await expect(visitor.getByText('marca, mas fechou o placar por enquanto.')).toBeVisible()
  await expect(seated.getByRole('button', { name: 'Assumir' })).toHaveCount(0)

  // Fechou o aplicativo: aí quem joga pode assumir, e quem só olha não.
  await scorer.goto('about:blank')
  await expect(visitor.getByText('marca, mas saiu do ar.')).toBeVisible({ timeout: 40_000 })
  await expect(visitor.getByRole('button', { name: 'Assumir' })).toHaveCount(0)
  await seated.getByRole('button', { name: 'Assumir' }).click()
  await scoreButton(seated, 'Tião e Chico').click()
  await expectScore(visitor, ['Neide e Paula', 1], ['Tião e Chico', 1])
})

test('nenhuma porta dos fundos: o servidor recusa ponto de quem não marca', async () => {
  const { players, group } = await groupOf(4, 'Tranca')
  const { id } = await call(players[0].client, 'create_match', { p_group_id: group.id, p_seats: players.map((player) => player.id) })
  for (const player of players.slice(1)) {
    const { error } = await player.client.rpc('match_action', { p_match_id: id, p_version: 0, p_action: 'win_hand', p_side: 'A' })
    expect(error).not.toBeNull()
  }
  const { error, count } = await players[1].client.from('matches').update({ score_a: 11 }, { count: 'exact' }).eq('id', id)
  expect(Boolean(error) || count === 0).toBe(true)
})
