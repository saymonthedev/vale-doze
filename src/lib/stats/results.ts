import type { MatchResult, People, ResultItem } from '@/lib/types'

/** Troca os ids das duplas pelas pessoas, no formato que as listas desenham. */
export function withPeople(results: MatchResult[], people: People): ResultItem[] {
  return results.map((result) => ({
    ...result,
    a: result.a.map((id) => people[id]).filter(Boolean),
    b: result.b.map((id) => people[id]).filter(Boolean),
  }))
}
