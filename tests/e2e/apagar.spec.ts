import type { Page } from '@playwright/test'
import { Table } from '../backend/helpers'
import { expect, groupOf, test } from './support'

const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Seções do grupo' }).getByRole('link', { name, exact: true })

test('apagada a única partida, o ranking zera na hora em todos os celulares', async ({ phone }) => {
  const { players, group } = await groupOf(5, 'Uma Só')
  const base = `/grupos/${group.slug}`
  const match = await (await Table.open(group, players.slice(0, 4))).finish('A', 7)
  const room = `/partida/${match.id}`
  const [leader, ranking, inRoom] = await Promise.all([phone(players[0], room), phone(players[1], `${base}/dashboard`), phone(players[2], room)])

  await expect(ranking.getByRole('heading', { name: 'Ranking do Mais Pitoco' })).toBeVisible()
  await expect(ranking.getByText('3 online')).toBeVisible()
  await expect(inRoom.getByRole('button', { name: 'Revanche' })).toBeVisible()
  await expect(inRoom.getByRole('button', { name: 'Apagar partida' })).toHaveCount(0)

  await leader.getByRole('button', { name: 'Apagar partida' }).click()
  await leader.getByRole('dialog', { name: 'Apagar esta partida?' }).getByRole('button', { name: 'Apagar' }).click()
  await leader.waitForURL(`${base}/partidas`)
  await expect(leader.getByText('Partida apagada.')).toBeVisible()
  await expect(leader.getByRole('heading', { name: 'Nenhuma partida encerrada' })).toBeVisible()

  // Quem estava olhando vê os números sumirem e fica sabendo por quê.
  await expect(ranking.getByText('Zeca apagou 1 partida')).toBeVisible()
  await expect(ranking.getByRole('heading', { name: 'O ranking começa na primeira partida' })).toBeVisible()
  await expect(ranking.getByRole('heading', { name: 'Ranking do Mais Pitoco' })).toHaveCount(0)
  await expect(inRoom.getByRole('heading', { name: 'Não achamos essa partida' })).toBeVisible()

  // A carta também: quem tinha vencido volta a ser estreante.
  await ranking.goto(`/perfil/${players[0].login}`)
  await expect(ranking.getByText('Estreante').first()).toBeVisible()
})

test('quem lidera marca o que quer apagar no histórico, ou apaga tudo pela aba Editar', async ({ phone }) => {
  const { players, group } = await groupOf(5, 'Faxina')
  const base = `/grupos/${group.slug}`
  // Dupla A: Zeca e Tião.
  for (const [winner, loser] of [['A', 3], ['B', 5], ['A', 9]] as const) await (await Table.open(group, players.slice(0, 4))).finish(winner, loser)

  const [leader, member] = await Promise.all([phone(players[0], `${base}/partidas`), phone(players[1], `${base}/partidas`)])
  await expect(member.getByRole('link', { name: /Partida 3/ })).toBeVisible()
  await expect(member.getByText('2 online')).toBeVisible()
  await expect(member.getByRole('button', { name: 'Apagar partidas' })).toHaveCount(0)

  // Desistiu: nada muda, e a navegação volta para o lugar.
  const bar = leader.getByRole('navigation', { name: 'Principal' }).filter({ visible: true })
  await leader.getByRole('button', { name: 'Apagar partidas' }).click()
  await expect(bar).toHaveCount(0)
  await leader.getByRole('button', { name: 'Marcar todas' }).click()
  await expect(leader.getByRole('button', { name: 'Apagar 3 partidas' })).toBeEnabled()
  await leader.getByRole('button', { name: 'Cancelar' }).click()
  await expect(bar).toHaveCount(1)
  await expect(leader.getByRole('button', { name: 'Apagar partidas' })).toBeFocused()

  await leader.getByRole('button', { name: 'Apagar partidas' }).click()
  await expect(leader.getByRole('button', { name: 'Apagar', exact: true })).toBeDisabled()
  await leader.getByRole('checkbox', { name: /Partida 3/ }).check()
  await leader.getByRole('checkbox', { name: /Partida 2/ }).check()
  await leader.getByRole('checkbox', { name: /Partida 3/ }).uncheck()
  await leader.getByRole('button', { name: 'Apagar 1 partida' }).click()
  await leader.getByRole('dialog', { name: 'Apagar esta partida?' }).getByRole('button', { name: 'Apagar' }).click()
  await expect(leader.getByText('Partida apagada.')).toBeVisible()
  for (const page of [leader, member]) {
    await expect(page.getByRole('link', { name: /Partida 2/ })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /Partida 3/ })).toBeVisible()
  }

  // Sem a derrota que foi apagada, a dupla fica invicta.
  await tab(leader, 'Ranking').click()
  await expect(leader.getByText('2 V, 0 D, 100%').filter({ visible: true }).first()).toBeVisible()

  await tab(leader, 'Editar grupo').click()
  await expect(leader.getByText(/^2 partidas encerradas/)).toBeVisible()
  await leader.getByRole('button', { name: 'Apagar todo o histórico' }).click()
  const sheet = leader.getByRole('dialog', { name: 'Apagar todo o histórico?' })
  await sheet.getByLabel('Para confirmar, digite Faxina').fill('Outro grupo')
  await sheet.getByRole('button', { name: 'Apagar' }).click()
  await expect(sheet.getByText(/^O nome não confere/)).toBeVisible()
  await sheet.getByLabel('Para confirmar, digite Faxina').fill('faxina')
  await sheet.getByRole('button', { name: 'Apagar' }).click()
  await expect(leader.getByText('Histórico apagado.')).toBeVisible()
  await expect(leader.getByText('Nenhuma partida encerrada por enquanto.')).toBeVisible()

  await expect(member.getByText('Zeca apagou o histórico')).toBeVisible()
  await expect(member.getByRole('heading', { name: 'Nenhuma partida encerrada' })).toBeVisible()
  await tab(leader, 'Ranking').click()
  await expect(leader.getByRole('heading', { name: 'O ranking começa na primeira partida' })).toBeVisible()
})
