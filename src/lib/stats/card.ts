import { formatNumber, plural } from '@/lib/format'
import type { PlayerStats } from '@/lib/types'

// A carta do jogador só tem números das partidas encerradas, sem nota inventada. O número
// grande é a porcentagem de vitórias, e o naipe da carta sai dele: dá para conferir olhando.

export type Tier = 'cafe' | 'picafumo' | 'espadilha' | 'copas' | 'zap'

export type CardStat = {
  value: string
  /** Curto, para caber na carta. */
  label: string
  /** Por extenso, para quem usa leitor de tela. */
  spoken: string
}

export type PlayerCard = {
  /** De 0 a 100, arredondada. Nula: ainda não terminou nenhuma partida. */
  winRate: number | null
  tier: Tier
  /** Quantas partidas faltam para a carta ganhar naipe. */
  matchesToRank: number
  /** Os seis números da frente. */
  stats: CardStat[]
}

/** A força das manilhas, da mais alta para a mais baixa, e a porcentagem de vitórias de cada uma. */
const LADDER = [
  { tier: 'zap', label: 'Zap', from: 70 },
  { tier: 'copas', label: 'Copas', from: 60 },
  { tier: 'espadilha', label: 'Espadilha', from: 50 },
  { tier: 'picafumo', label: 'Pica-fumo', from: 0 },
] as const

/** Com menos que isso, uma partida só viraria a carta de cabeça para baixo. */
export const MATCHES_TO_RANK = 5

const average = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
const perMatch = (total: number, matches: number) => average.format(matches ? total / matches : 0)

export function buildCard(stats: PlayerStats | null): PlayerCard {
  const { matches, wins, losses, points, best_win_streak: streak } = stats ?? { matches: 0, wins: 0, losses: 0, points: 0, best_win_streak: 0 }
  const winRate = matches ? Math.round((100 * wins) / matches) : null
  const counted = (value: number, one: string, many: string): CardStat => {
    const label = value === 1 ? one : many
    return { value: formatNumber(value), label, spoken: label }
  }
  return {
    winRate,
    tier: tierOf(winRate, matches),
    matchesToRank: Math.max(0, MATCHES_TO_RANK - matches),
    stats: [
      counted(wins, 'vitória', 'vitórias'),
      counted(losses, 'derrota', 'derrotas'),
      counted(matches, 'partida', 'partidas'),
      // Ao lado das vitórias: "21 vitórias, 13 seguidas". E "por jogo" logo abaixo dos pontos.
      { value: formatNumber(streak), label: streak === 1 ? 'seguida' : 'seguidas', spoken: 'na melhor sequência de vitórias' },
      counted(points, 'ponto', 'pontos'),
      { value: perMatch(points, matches), label: 'por jogo', spoken: 'pontos por partida' },
    ],
  }
}

export function tierOf(winRate: number | null, matches: number): Tier {
  if (winRate === null || matches < MATCHES_TO_RANK) return 'cafe'
  return LADDER.find(({ from }) => winRate >= from)!.tier
}

export function tierLabel({ tier, winRate }: PlayerCard) {
  if (winRate === null) return 'Estreante'
  return LADDER.find((step) => step.tier === tier)?.label ?? 'Café com leite'
}

/** Que carta é essa e o que falta para a próxima. */
export function tierNote(card: PlayerCard) {
  const step = LADDER.findIndex(({ tier }) => tier === card.tier)
  if (step < 0) return `Café com leite: ${card.matchesToRank === 1 ? 'falta' : 'faltam'} ${plural(card.matchesToRank, 'partida', 'partidas')} para a carta ganhar naipe.`
  if (step === 0) return `Carta Zap, a mais alta: ${LADDER[0].from}% de vitórias ou mais.`
  const above = LADDER[step - 1]
  return `Carta ${LADDER[step].label}. Com ${above.from}% de vitórias, vira ${above.label}.`
}

export type Detail = { value: string; label: string; note: string }

/** Os números que não cabem na carta. Também saem direto das partidas. */
export function details(stats: PlayerStats): Detail[] {
  const share = (hits: number, total: number) => `${Math.round((100 * hits) / total)}%`
  const list: (Detail | false)[] = [
    { value: perMatch(stats.points, stats.matches), label: 'Pontos por partida', note: 'Média da dupla, de 12 possíveis' },
    { value: perMatch(stats.points_against, stats.matches), label: 'Pontos sofridos', note: 'Média que a outra dupla faz' },
    stats.recent_matches > 1 && {
      value: `${stats.recent_wins}/${stats.recent_matches}`,
      label: 'Últimas partidas',
      note: `Vitórias nas últimas ${stats.recent_matches}`,
    },
    stats.close_matches > 0 && {
      value: `${stats.close_wins}/${stats.close_matches}`,
      label: 'Partidas apertadas',
      note: 'Vitórias quando quem perdeu fez 9 ou mais',
    },
    { value: formatNumber(stats.partners), label: stats.partners === 1 ? 'Parceiro' : 'Parceiros', note: 'Pessoas com quem já fez dupla' },
    // Quem marca de um em um não registra pedido de truco: sem dado, sem número.
    stats.raises > 0 && {
      value: share(stats.raises_won, stats.raises),
      label: 'Fez correr',
      note: `A outra dupla correu em ${formatNumber(stats.raises_won)} de ${plural(stats.raises, 'truco pedido', 'trucos pedidos')}`,
    },
    stats.raises_faced > 0 && {
      value: share(stats.raises_held, stats.raises_faced),
      label: 'Encarou o truco',
      note: `A dupla não correu em ${formatNumber(stats.raises_held)} de ${plural(stats.raises_faced, 'truco recebido', 'trucos recebidos')}`,
    },
  ]
  return list.filter((detail) => detail !== false)
}
