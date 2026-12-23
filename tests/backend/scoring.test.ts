import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Table, call, db, newGroup, newPlayers, refusal, type Group, type Player, type Side } from './helpers'

// Cada teste joga uma partida nova. Cadeiras: 0 e 2 são a dupla A, 1 e 3 a dupla B.
let players: Player[]
let group: Group
let table: Table

beforeAll(async () => {
  players = await newPlayers(4)
  group = await newGroup(players)
})
beforeEach(async () => {
  await db`update public.matches set status = 'cancelled', cancelled_at = now()
    where group_id = ${group.id} and status = 'in_progress'`
  table = await Table.open(group, players)
})
afterAll(() => db.end())

const forbidden = async (promise: Promise<unknown>, hint: string) => expect((await refusal(promise)).hint).toBe(hint)

describe('valor da mão', () => {
  it('mão comum vale 1', async () => {
    await table.act('win_hand', 'A')
    await table.act('win_hand', 'B')
    await table.act('win_hand', 'B')
    expect(table.score).toEqual([1, 2])
  })

  it.each([
    [3, 1],
    [6, 2],
    [9, 3],
    [12, 4],
  ])('mão de %i, com %i pedido(s) aceito(s), vale isso para quem ganhar', async (value, calls) => {
    let side: Side = 'A'
    for (let index = 0; index < calls; index++) {
      await table.act('call_raise', side)
      await table.act('accept_raise')
      side = side === 'A' ? 'B' : 'A'
    }
    expect(table.state.hand.stake).toBe(value)
    await table.act('win_hand', 'B')
    expect(table.score).toEqual([0, value])
  })

  it.each([
    ['truco', 0, 1],
    ['seis', 1, 3],
    ['nove', 2, 6],
    ['doze', 3, 9],
  ])('quem corre do %s entrega o valor anterior', async (_, counters, points) => {
    await table.act('call_raise', 'A')
    for (let index = 0; index < counters; index++) await table.act('counter_raise')
    const caller: Side = counters % 2 === 0 ? 'A' : 'B'
    expect(table.state.hand.raise_by).toBe(caller)
    await table.act('fold_raise')
    expect(table.score).toEqual(caller === 'A' ? [points, 0] : [0, points])
    expect(table.state.hand).toMatchObject({ stake: 1, raise_by: null, raise_to: null, number: 2 })
  })

  it('os pedidos se alternam: quem pediu não aumenta o próprio pedido', async () => {
    await table.act('call_raise', 'A')
    await forbidden(table.act('call_raise', 'A'), 'raise_pending')
    await table.act('accept_raise')
    expect(table.state.options).toMatchObject({ raise_a: false, raise_b: true })
    await forbidden(table.act('call_raise', 'A'), 'raise_forbidden')
    await table.act('call_raise', 'B')
    expect(table.state.hand.raise_to).toBe(6)
  })

  it('doze é o teto', async () => {
    await table.act('call_raise', 'A')
    for (let index = 0; index < 3; index++) await table.act('counter_raise')
    expect(table.state.hand.raise_to).toBe(12)
    expect(table.state.options.counter_raise).toBe(false)
    await forbidden(table.act('counter_raise'), 'raise_forbidden')
    await table.act('accept_raise')
    expect(table.state.options).toMatchObject({ raise_a: false, raise_b: false })
    await forbidden(table.act('call_raise', 'A'), 'raise_forbidden')
  })

  it('com um pedido no ar, não dá para marcar antes da resposta', async () => {
    await table.act('call_raise', 'A')
    expect(table.state.options.win_hand).toBe(false)
    await forbidden(table.act('win_hand', 'A'), 'raise_pending')
    await forbidden(table.act('tie_hand'), 'raise_pending')
    await forbidden(table.act('trick', 'A'), 'raise_pending')
    await forbidden(table.act('set_stake', null, 6), 'raise_pending')
    expect(table.score).toEqual([0, 0])
  })

  it('sem pedido no ar, não há o que responder', async () => {
    for (const action of ['accept_raise', 'counter_raise', 'fold_raise']) await forbidden(table.act(action), 'no_raise')
  })

  it('não aumenta quem já fecharia a partida com o valor atual', async () => {
    await table.startAt(9, 0)
    await table.act('call_raise', 'A')
    // A tem 9: aceitando o seis de volta jogaria pela partida, então B pode pedir e A não.
    await table.act('accept_raise')
    await table.act('call_raise', 'B')
    expect(table.state.options.counter_raise).toBe(false)
    await forbidden(table.act('counter_raise'), 'raise_forbidden')
  })

  it('o valor pode ser escolhido direto, sem dizer quem pediu', async () => {
    await table.act('set_stake', null, 6)
    await table.act('win_hand', 'A')
    expect(table.score).toEqual([6, 0])
    expect(table.state.hand.stake).toBe(1)
    await forbidden(table.act('set_stake', null, 5), 'raise_forbidden')
  })

  it('só oferece valores possíveis para o placar', async () => {
    expect(table.state.options.stakes).toEqual([1, 3, 6, 9, 12])
    await table.startAt(10, 10)
    expect(table.state.options.stakes).toEqual([1, 3])
    await forbidden(table.act('set_stake', null, 6), 'raise_forbidden')
  })
})

describe('rodadas e empates', () => {
  it.each<[string, (Side | null)[], [number, number]]>([
    ['duas seguidas', ['A', 'A'], [1, 0]],
    ['uma de cada e a terceira decide', ['A', 'B', 'B'], [0, 1]],
    ['empate na 1ª: decide a 2ª', [null, 'B'], [0, 1]],
    ['empate na 1ª e na 2ª: decide a 3ª', [null, null, 'A'], [1, 0]],
    ['empate na 2ª: leva quem fez a 1ª', ['B', null], [0, 1]],
    ['empate na 3ª: leva quem fez a 1ª', ['A', 'B', null], [1, 0]],
    ['três empates: ninguém pontua', [null, null, null], [0, 0]],
  ])('%s', async (_, tricks, score) => {
    for (const side of tricks) await table.act('trick', side)
    expect(table.score).toEqual(score)
    expect(table.state.hand).toMatchObject({ number: 2, tricks: [] })
  })

  it('a rodada decidida usa o valor da mão', async () => {
    await table.act('call_raise', 'B')
    await table.act('accept_raise')
    await table.act('trick', 'A')
    expect(table.state.hand.tricks).toEqual(['A'])
    await table.act('trick', 'A')
    expect(table.score).toEqual([3, 0])
  })

  it('mão empatada passa as cartas adiante', async () => {
    await table.act('tie_hand')
    expect(table.score).toEqual([0, 0])
    expect(table.dealer).toBe(1)
  })
})

describe('mão de onze', () => {
  it('jogando, vale 3; correndo, a outra dupla leva 1', async () => {
    await table.startAt(11, 5)
    expect(table.state.hand).toMatchObject({ kind: 'eleven', eleven_side: 'A', eleven_accepted: false })
    await table.act('play_eleven')
    await table.act('win_hand', 'B')
    expect(table.score).toEqual([11, 8])

    expect(table.state.hand).toMatchObject({ kind: 'eleven', eleven_accepted: false })
    await table.act('fold_eleven')
    expect(table.score).toEqual([11, 9])
  })

  it('não tem truco', async () => {
    await table.startAt(4, 11)
    expect(table.state.hand.eleven_side).toBe('B')
    expect(table.state.options).toMatchObject({ raise_a: false, raise_b: false, stakes: [] })
    await forbidden(table.act('call_raise', 'A'), 'raise_forbidden')
    await table.act('play_eleven')
    await forbidden(table.act('call_raise', 'A'), 'raise_forbidden')
    await forbidden(table.act('set_stake', null, 6), 'raise_forbidden')
  })

  it('dá para marcar direto, sem passar pela decisão', async () => {
    // Ponto para a outra dupla: correram.
    await table.startAt(11, 5)
    const folded = await table.act('win_hand', 'B')
    expect(folded.events[0].type).toBe('eleven_folded')
    expect(table.score).toEqual([11, 6])
    // Ponto para quem tem 11: jogaram e ganharam.
    await table.act('win_hand', 'A')
    expect(table.state).toMatchObject({ status: 'finished', winner: 'A', score_a: 12, score_b: 6 })
  })

  it('registrar uma rodada quer dizer que decidiram jogar', async () => {
    await table.startAt(11, 2)
    await table.act('trick', 'B')
    expect(table.state.hand).toMatchObject({ eleven_accepted: true, stake: 3 })
    await table.act('trick', 'B')
    expect(table.score).toEqual([11, 5])
  })

  it('só existe para uma dupla com 11', async () => {
    await refusal(table.act('play_eleven'))
    await refusal(table.act('fold_eleven'))
  })
})

describe('mão de ferro', () => {
  it('com 11 a 11, quem ganhar leva a partida, sem truco e sem correr', async () => {
    await table.startAt(11, 11)
    expect(table.state.hand).toMatchObject({ kind: 'iron', eleven_side: null, stake: 1 })
    await forbidden(table.act('call_raise', 'A'), 'raise_forbidden')
    await refusal(table.act('fold_eleven'))
    await table.act('tie_hand')
    expect(table.state).toMatchObject({ status: 'in_progress', hand: { kind: 'iron' } })
    await table.act('win_hand', 'B')
    expect(table.state).toMatchObject({ status: 'finished', winner: 'B', score_a: 11, score_b: 12 })
  })
})

describe('mão e pé', () => {
  it('as cartas passam para a direita a cada mão, qualquer que seja o resultado', async () => {
    expect(table.dealer).toBe(0)
    await table.act('win_hand', 'A')
    expect(table.dealer).toBe(1)
    await table.act('call_raise', 'A')
    await table.act('accept_raise')
    expect(table.dealer).toBe(1)
    await table.act('win_hand', 'B')
    expect(table.dealer).toBe(2)
    await table.act('call_raise', 'B')
    await table.act('fold_raise')
    expect(table.dealer).toBe(3)
    await table.act('tie_hand')
    expect(table.dealer).toBe(0)
  })

  it('começa por quem foi escolhido para dar as cartas', async () => {
    await call(players[0].client, 'cancel_match', { p_match_id: table.id })
    const other = await Table.open(group, players, { dealer: 2 })
    expect(other.dealer).toBe(2)
    await other.act('win_hand', 'A')
    expect(other.dealer).toBe(3)
  })

  it('marcou, já é a próxima mão', async () => {
    for (const [index, side] of (['A', 'B', 'B', 'A', 'B'] as const).entries()) {
      await table.act('win_hand', side)
      expect(table.state.hand).toMatchObject({ number: index + 2, dealer: (index + 1) % 4, stake: 1 })
    }
    expect(table.hands).toEqual(['A1', 'B1', 'B1', 'A1', 'B1'])
  })

  it.each([
    ['1 toque é uma mão', 1, 1],
    ['2 toques são duas mãos de 1: alguém esqueceu de marcar a anterior', 2, 2],
    ['3 toques são um truco', 3, 1],
    ['4 toques são um truco e a mão esquecida', 4, 2],
    ['5 toques são um truco e duas de 1', 5, 3],
    ['6 toques são uma seizada', 6, 1],
    ['7 toques são um seis e mais uma', 7, 2],
    ['9 toques são um nove', 9, 1],
    ['11 toques são um nove e duas de 1', 11, 3],
  ])('somando de 1 em 1, %s', async (_, taps, hands) => {
    await table.taps('B', taps)
    expect(table.score).toEqual([0, taps])
    expect(table.hands).toEqual([`B${taps}`])
    expect(table.state.hand.number).toBe(1 + hands)
    expect(table.dealer).toBe(hands % 4)
    // A mão seguinte, de quem for, anda uma cadeira.
    if (taps < 11) {
      await table.act('win_hand', 'A')
      expect(table.dealer).toBe((hands + 1) % 4)
    }
  })

  it('dá o mesmo resultado que marcar o valor direto', async () => {
    await table.taps('B', 6)
    const oneByOne = { score: table.score, hands: table.hands, hand: table.state.hand }

    await call(players[0].client, 'cancel_match', { p_match_id: table.id })
    const direct = await Table.open(group, players)
    await direct.act('set_stake', null, 6)
    await direct.act('win_hand', 'B')
    expect({ score: direct.score, hands: direct.hands, hand: direct.state.hand }).toEqual(oneByOne)
  })

  it('a mão esquecida pode ter sido da outra dupla', async () => {
    await table.act('win_hand', 'B')
    await table.act('win_hand', 'A')
    expect(table.score).toEqual([1, 1])
    expect(table.dealer).toBe(2)
  })

  it('passar por 11 de 1 em 1 não abre a mão de onze no meio da contagem', async () => {
    await table.startAt(9, 4)
    await table.taps('A', 2)
    expect(table.state.hand.kind).toBe('eleven')
    await table.act('fix_hand', 'A', 3)
    expect(table.state).toMatchObject({ status: 'finished', winner: 'A', score_a: 12, score_b: 4 })
  })

  it('perder a mão de onze marcando de 1 em 1 também funciona', async () => {
    await table.startAt(11, 4)
    const dealer = table.dealer
    await table.taps('B', 3)
    expect(table.score).toEqual([11, 7])
    expect(table.dealer).toBe((dealer + 1) % 4)
  })
})

describe('quem marca também erra', () => {
  it('ponto na dupla errada: um toque passa para a outra, e a ordem não muda', async () => {
    await table.act('win_hand', 'A')
    await table.act('win_hand', 'A')
    const { events } = await table.act('fix_hand', 'B', 1)
    expect(table.score).toEqual([1, 1])
    expect(table.hands).toEqual(['A1', 'B1'])
    expect(table.state.hand).toMatchObject({ number: 3, dealer: 2 })
    expect(events[0]).toMatchObject({ type: 'hand_fixed', side: 'B', hand_number: 2, details: { position: 2, from: 'A1', to: 'B1' } })
  })

  it('o truco inteiro também troca de dupla', async () => {
    await table.act('call_raise', 'A')
    await table.act('accept_raise')
    await table.act('win_hand', 'A')
    await table.act('fix_hand', 'B', 3)
    expect(table.score).toEqual([0, 3])
    expect(table.dealer).toBe(1)
  })

  it('tirar de uma e dar para a outra dá no mesmo, em qualquer ordem', async () => {
    await table.act('win_hand', 'A')
    await table.act('remove_point', 'A')
    expect(table.dealer).toBe(0)
    await table.act('win_hand', 'B')
    expect([table.score, table.dealer]).toEqual([[0, 1], 1])

    // Primeiro marcou na certa, depois tirou da errada.
    await table.act('win_hand', 'B')
    await table.act('win_hand', 'A')
    await table.act('remove_point', 'B')
    expect([table.score, table.dealer]).toEqual([[1, 1], 2])
    expect(table.hands).toEqual(['B1', 'A1'])
  })

  it('dá para corrigir uma mão lá atrás sem perder o que veio depois', async () => {
    for (const side of ['A', 'B', 'A', 'B'] as const) await table.act('win_hand', side)
    await table.act('call_raise', 'A')
    await table.act('accept_raise')
    await table.act('fix_hand', 'B', 3, undefined, 1)
    expect(table.hands).toEqual(['B3', 'B1', 'A1', 'B1'])
    expect(table.score).toEqual([1, 5])
    // A mão em jogo continua valendo três.
    expect(table.state.hand).toMatchObject({ number: 5, dealer: 0, stake: 3, raise_right: 'B' })
  })

  it('a mão que não aconteceu some da conta, e as cartas voltam uma cadeira', async () => {
    for (const side of ['A', 'B', 'B'] as const) await table.act('win_hand', side)
    await table.act('drop_hand', null, null, undefined, 2)
    expect(table.hands).toEqual(['A1', 'B1'])
    expect(table.score).toEqual([1, 1])
    expect(table.dealer).toBe(2)
    await table.act('drop_hand')
    expect([table.score, table.dealer]).toEqual([[1, 0], 1])
  })

  it('a mão marcada para alguém tinha empatado, e o contrário', async () => {
    await table.act('win_hand', 'A')
    await table.act('fix_hand', null)
    expect([table.score, table.hands, table.dealer]).toEqual([[0, 0], ['E'], 1])
    await table.act('fix_hand', 'B', 1)
    expect([table.score, table.hands, table.dealer]).toEqual([[0, 1], ['B1'], 1])
  })

  it('tirar um de três deixa duas mãos de 1; tirar os três apaga a mão', async () => {
    await table.act('set_stake', null, 3)
    await table.act('win_hand', 'A')
    await table.act('remove_point', 'A')
    expect([table.score, table.hands, table.dealer]).toEqual([[2, 0], ['A2'], 2])
    await table.act('remove_point', 'A')
    expect([table.score, table.dealer]).toEqual([[1, 0], 1])
    await table.act('remove_point', 'A')
    expect([table.score, table.hands, table.dealer]).toEqual([[0, 0], [], 0])
    await refusal(table.act('remove_point', 'A'))
  })

  it('o − tira da mão mais recente daquela dupla', async () => {
    await table.act('win_hand', 'A')
    await table.act('set_stake', null, 3)
    await table.act('win_hand', 'A')
    await table.act('win_hand', 'B')
    await table.act('remove_point', 'A')
    expect(table.hands).toEqual(['A1', 'A2', 'B1'])
    expect(table.score).toEqual([3, 1])
  })

  it('corrigir pode criar ou desfazer a mão de onze, e pode encerrar a partida', async () => {
    await table.startAt(10, 10)
    await table.act('win_hand', 'A')
    expect(table.state.hand).toMatchObject({ kind: 'eleven', eleven_side: 'A' })
    await table.act('fix_hand', 'B', 1)
    expect(table.state.hand).toMatchObject({ kind: 'eleven', eleven_side: 'B' })
    await table.act('fix_hand', null)
    expect(table.state.hand.kind).toBe('normal')
    await table.act('fix_hand', 'B', 3)
    expect(table.state).toMatchObject({ status: 'finished', winner: 'B', score_a: 10, score_b: 12 })
  })

  it('recusa valor impossível, correção sem mudança e mão que não existe', async () => {
    await forbidden(table.act('fix_hand', 'A', 1), 'hand_closed')
    await forbidden(table.act('drop_hand'), 'hand_closed')
    await table.act('win_hand', 'A')
    await forbidden(table.act('fix_hand', 'A', 1), 'nothing_to_change')
    for (const value of [0, 13, null]) await refusal(table.act('fix_hand', 'A', value))
    for (const hand of [0, 2, -1]) await forbidden(table.act('fix_hand', 'B', 1, undefined, hand), 'hand_closed')
    expect(table.score).toEqual([1, 0])
  })

  it('depois de um placar corrigido à mão, o que veio antes fica fechado', async () => {
    await table.act('win_hand', 'A')
    await table.act('set_score', null, null, [5, 5])
    await forbidden(table.act('fix_hand', 'B', 1), 'hand_closed')
    await forbidden(table.act('fix_hand', 'B', 1, undefined, 1), 'hand_closed')
    // O − continua valendo, sem mexer na ordem.
    await table.act('remove_point', 'A')
    expect([table.score, table.dealer]).toEqual([[4, 5], 1])
    await table.act('win_hand', 'B')
    await table.act('fix_hand', 'A', 3)
    expect(table.score).toEqual([7, 5])
    expect(table.dealer).toBe(2)
  })

  it('dá para acertar quem é o pé a qualquer momento', async () => {
    await table.act('win_hand', 'A')
    await table.act('win_hand', 'A')
    for (const seat of [0, 3, 1]) {
      await table.act('set_dealer', null, seat)
      expect(table.dealer).toBe(seat)
    }
    await table.act('win_hand', 'B')
    expect(table.dealer).toBe(2)
    await refusal(table.act('set_dealer', null, 4))
  })

  it('corrigir o placar na mão não mexe na ordem', async () => {
    await table.act('win_hand', 'A')
    await table.act('set_score', null, null, [7, 9])
    expect(table.score).toEqual([7, 9])
    expect(table.dealer).toBe(1)
  })
})

describe('desfazer', () => {
  it('volta um passo por vez até o começo, com tudo no lugar', async () => {
    const now = () => ({ score: table.score, hands: table.hands, hand: table.state.hand })
    const snapshots = [now()]
    const steps: Parameters<Table['act']>[] = [
      ['win_hand', 'A'],
      ['fix_hand', 'A', 2],
      ['fix_hand', 'A', 3],
      ['fix_hand', 'B', 3],
      ['trick', 'B'],
      ['remove_point', 'B'],
      ['call_raise', 'B'],
      ['counter_raise'],
      ['fold_raise'],
      ['set_dealer', null, 0],
      ['drop_hand', null, null, undefined, 1],
      ['set_score', null, null, [10, 11]],
      ['play_eleven'],
      ['trick', 'A'],
    ]
    for (const step of steps) {
      await table.act(...step)
      snapshots.push(now())
    }
    for (let index = steps.length - 1; index >= 0; index--) {
      await table.act('undo')
      expect(now(), `desfazendo ${steps[index][0]}`).toEqual(snapshots[index])
    }
    expect(table.state.options.undo).toBe(false)
    await forbidden(table.act('undo'), 'nothing_to_undo')
  })

  it('nada some do registro: o lance fica marcado e o desfazer também entra', async () => {
    await table.act('win_hand', 'A')
    const { events } = await table.act('undo')
    expect(events).toHaveLength(2)
    expect(events[0]).toMatchObject({ type: 'hand_won', undone_by: players[0].id })
    expect(events[1]).toMatchObject({ type: 'undone', actor_id: players[0].id, details: { type: 'hand_won' } })
    await table.refresh()
    expect(table.events.map((event) => event.type)).toEqual(['match_started', 'hand_won', 'undone'])
  })

  it('depois de desfazer, a contagem de 1 em 1 continua de onde estava', async () => {
    await table.taps('A', 3)
    await table.act('undo')
    expect(table.hands).toEqual(['A2'])
    await table.act('fix_hand', 'A', 3)
    expect(table.score).toEqual([3, 0])
    expect(table.dealer).toBe(1)
  })
})

describe('encerramento', () => {
  it('fecha sozinha em 12, com vencedor, placar e duração', async () => {
    await table.startAt(10, 7)
    await table.act('set_stake', null, 3)
    const { match, events } = await table.act('win_hand', 'A')
    // 10 + 3 passaria de 12: o placar para em 12.
    expect(match).toMatchObject({ status: 'finished', winner: 'A', score_a: 12, score_b: 7 })
    expect(match.finished_at).toBeTruthy()
    expect(events.map((event: { type: string }) => event.type)).toEqual(['hand_won', 'match_finished'])
    expect(events[0].points).toBe(3)
    expect(events[1].details).toMatchObject({ hands: 1 })
  })

  it('doze direto de zero a zero', async () => {
    await table.act('call_raise', 'B')
    for (let index = 0; index < 3; index++) await table.act('counter_raise')
    await table.act('accept_raise')
    await table.act('win_hand', 'B')
    expect(table.state).toMatchObject({ status: 'finished', winner: 'B', score_a: 0, score_b: 12 })
  })

  it('depois de encerrada, nada muda o placar', async () => {
    await table.finish('A', 3)
    for (const [action, side, value] of [
      ['win_hand', 'B', null],
      ['fix_hand', 'A', 1],
      ['drop_hand', null, null],
      ['remove_point', 'A', null],
      ['undo', null, null],
      ['set_dealer', null, 1],
    ] as const) {
      await forbidden(table.act(action, side, value), 'match_closed')
    }
    await refusal(call(players[0].client, 'cancel_match', { p_match_id: table.id }))
    await table.refresh()
    expect(table.score).toEqual([12, 3])
  })

  it('o banco recusa um segundo resultado e placares impossíveis', async () => {
    await table.finish('A')
    await expect(db`insert into public.match_events (match_id, group_id, seq, type, score_a, score_b)
      values (${table.id}, ${group.id}, 999, 'match_finished', 12, 0)`).rejects.toThrow(/match_events_single_result_idx/)
    for (const [a, b, winner] of [
      [12, 12, 'A'],
      [13, 0, 'A'],
      [11, 5, 'A'],
      [12, 5, 'B'],
    ]) {
      await expect(
        db`update public.matches set score_a = ${a}, score_b = ${b}, winner = ${winner} where id = ${table.id}`,
      ).rejects.toThrow(/check constraint/)
    }
  })

  it('não fecha a partida por correção manual', async () => {
    await refusal(table.act('set_score', null, null, [12, 0]))
    await refusal(table.act('set_score', null, null, [-1, 0]))
    await forbidden(table.act('set_score', null, null, [0, 0]), 'nothing_to_change')
    await refusal(table.act('remove_point', 'A'))
    await refusal(table.act('dobrar', 'A'))
  })
})
