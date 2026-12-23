import { describe, expect, it } from 'vitest'
import { drawDuos, pickOne } from '@/lib/match/draw'

/** Gerador com semente, para o teste dar sempre o mesmo resultado. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

const SEATS = ['Zeca', 'Neide', 'Tião', 'Paula']
const partnerOf = (seats: string[], name: string) => seats[(seats.indexOf(name) + 2) % 4]

describe('sorteio das duplas', () => {
  it('as três divisões possíveis saem com a mesma chance, para qualquer pessoa', () => {
    const random = seeded(12)
    const rounds = 30_000
    const partners = Object.fromEntries(SEATS.map((name) => [name, {} as Record<string, number>]))
    for (let round = 0; round < rounds; round++) {
      const seats = drawDuos(SEATS, random)
      for (const name of SEATS) partners[name][partnerOf(seats, name)] = (partners[name][partnerOf(seats, name)] ?? 0) + 1
    }
    for (const name of SEATS) {
      expect(Object.keys(partners[name]).sort()).toEqual(SEATS.filter((other) => other !== name).sort())
      for (const times of Object.values(partners[name])) expect(Math.abs(times / rounds - 1 / 3)).toBeLessThan(0.01)
    }
  })

  it('ninguém some nem se repete, quem segura o celular fica no lugar e no máximo dois se levantam', () => {
    const random = seeded(7)
    let seats = SEATS
    for (let round = 0; round < 500; round++) {
      const next = drawDuos(seats, random)
      expect([...next].sort()).toEqual([...SEATS].sort())
      expect(next[0]).toBe(seats[0])
      expect(next.filter((name, seat) => name !== seats[seat]).length).toBeLessThanOrEqual(2)
      seats = next
    }
  })

  it('não mexe na mesa que recebeu', () => {
    const before = [...SEATS]
    drawDuos(SEATS, () => 0)
    expect(SEATS).toEqual(before)
  })

  it('pickOne alcança todas as opções, da primeira à última', () => {
    expect(pickOne(SEATS, () => 0)).toBe('Zeca')
    expect(pickOne(SEATS, () => 0.999999)).toBe('Paula')
  })
})
