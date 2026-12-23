import type { PlayerStats } from '@/lib/types'

// A carta do jogador. Cada atributo sai das partidas encerradas, em uma escala de 30 a 99
// em que 68 é o jogador médio: meio a meio nas vitórias, meio a meio nos trucos.
//
// Com poucas partidas, um resultado só diria demais. Por isso cada taxa começa puxada para
// a média, como se a pessoa já tivesse algumas partidas empatadas nas costas, e esse peso
// some conforme ela joga.

export type AttributeKey = 'ata' | 'def' | 'fri' | 'par' | 'emb' | 'ble' | 'cor' | 'rod'

export type Attribute = {
  key: AttributeKey
  short: string
  label: string
  value: number
  /** O número real por trás da nota. */
  detail: string
}

export type Tier = 'cafe' | 'picafumo' | 'espadilha' | 'copas' | 'zap'

export type PlayerCard = {
  overall: number
  tier: Tier
  /** Só depois de ter partidas suficientes a carta ganha naipe. */
  matchesToRank: number
  style: string
  /** Os seis da frente da carta. */
  front: Attribute[]
  all: Attribute[]
}

export const TIERS: Record<Tier, { label: string; hint: string; from: number }> = {
  cafe: { label: 'Café com leite', hint: 'Ainda esquentando a cadeira', from: 0 },
  picafumo: { label: 'Pica-fumo', hint: 'Até 64', from: 0 },
  espadilha: { label: 'Espadilha', hint: 'De 65 a 74', from: 65 },
  copas: { label: 'Copas', hint: 'De 75 a 84', from: 75 },
  zap: { label: 'Zap', hint: '85 ou mais', from: 85 },
}

export const MATCHES_TO_RANK = 5

const AVERAGE = 68
const AVERAGE_POINTS = 9.5

const STYLES: Partial<Record<AttributeKey, string>> = {
  ata: 'Matador',
  def: 'Retranca',
  fri: 'Sangue frio',
  par: 'Parceirão',
  emb: 'Embalado',
  ble: 'Blefador',
  cor: 'Encardido',
}

const clamp = (value: number) => Math.round(Math.min(99, Math.max(30, value)))

/** Taxa puxada para a média por `weight` partidas imaginárias. */
const pulled = (hits: number, total: number, expected: number, weight: number) => (hits + weight * expected) / (total + weight)

const fromRate = (rate: number, expected = 0.5) => AVERAGE + (rate - expected) * 80

const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const percent = (hits: number, total: number) => `${Math.round((100 * hits) / total)}%`
const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`

export function buildCard(stats: PlayerStats | null): PlayerCard | null {
  if (!stats || stats.matches === 0) return null
  const n = stats.matches
  const average = (total: number) => (total + 8 * AVERAGE_POINTS) / (n + 8)

  const attributes: Record<AttributeKey, Attribute | null> = {
    ata: {
      key: 'ata',
      short: 'ATA',
      label: 'Ataque',
      value: clamp(AVERAGE + (average(stats.points) - AVERAGE_POINTS) * 12),
      detail: `Faz ${decimal.format(stats.points / n)} pontos por partida`,
    },
    def: {
      key: 'def',
      short: 'DEF',
      label: 'Defesa',
      value: clamp(AVERAGE + (AVERAGE_POINTS - average(stats.points_against)) * 12),
      detail: `Deixa o rival fazer ${decimal.format(stats.points_against / n)} por partida`,
    },
    fri: {
      key: 'fri',
      short: 'FRI',
      label: 'Frieza',
      value: clamp(fromRate(pulled(stats.close_wins, stats.close_matches, 0.5, 4))),
      detail: stats.close_matches
        ? `Ganhou ${stats.close_wins} de ${count(stats.close_matches, 'partida apertada', 'partidas apertadas')}`
        : 'Ainda sem partida apertada',
    },
    par: {
      key: 'par',
      short: 'PAR',
      label: 'Parceria',
      value: clamp(fromRate(stats.partner_rate)),
      detail: `Já jogou com ${count(stats.partners, 'parceiro', 'parceiros')}`,
    },
    emb: {
      key: 'emb',
      short: 'EMB',
      label: 'Embalo',
      value: clamp(fromRate(pulled(stats.recent_wins, stats.recent_matches, 0.5, 2))),
      detail:
        stats.recent_matches === 1
          ? stats.recent_wins
            ? 'Ganhou a única que jogou'
            : 'Perdeu a única que jogou'
          : `Ganhou ${stats.recent_wins} das últimas ${stats.recent_matches}`,
    },
    // Quem marca de um em um não registra pedido de truco: sem dado, sem nota.
    ble: stats.raises
      ? {
          key: 'ble',
          short: 'BLE',
          label: 'Blefe',
          value: clamp(fromRate(pulled(stats.raises_won, stats.raises, 0.4, 5), 0.4)),
          detail: `Fez correr em ${percent(stats.raises_won, stats.raises)} dos trucos da dupla`,
        }
      : null,
    cor: stats.raises_faced
      ? {
          key: 'cor',
          short: 'COR',
          label: 'Coragem',
          value: clamp(fromRate(pulled(stats.raises_held, stats.raises_faced, 0.55, 5), 0.55)),
          detail: `Encarou ${percent(stats.raises_held, stats.raises_faced)} dos trucos que levou`,
        }
      : null,
    rod: {
      key: 'rod',
      short: 'ROD',
      label: 'Rodagem',
      value: clamp(40 + 59 * (1 - Math.exp(-n / 40))),
      detail: count(n, 'partida nas costas', 'partidas nas costas'),
    },
  }

  const { ata, def, fri, par, emb, rod } = attributes as Record<AttributeKey, Attribute>
  const winning = fromRate(pulled(stats.wins, n, 0.5, 8))
  const overall = clamp(
    winning * 0.4 + ata.value * 0.12 + def.value * 0.12 + fri.value * 0.12 + par.value * 0.1 + emb.value * 0.08 + rod.value * 0.06,
  )

  const all = Object.values(attributes).filter((attribute) => attribute !== null)
  const strongest = all.filter(({ key }) => STYLES[key]).reduce((best, item) => (item.value > best.value ? item : best))

  return {
    overall,
    tier: tierOf(overall, n),
    matchesToRank: Math.max(0, MATCHES_TO_RANK - n),
    style: STYLES[strongest.key]!,
    front: [ata, def, fri, attributes.ble ?? rod, par, emb],
    all,
  }
}

export function tierOf(overall: number, matches: number): Tier {
  if (matches < MATCHES_TO_RANK) return 'cafe'
  if (overall >= TIERS.zap.from) return 'zap'
  if (overall >= TIERS.copas.from) return 'copas'
  if (overall >= TIERS.espadilha.from) return 'espadilha'
  return 'picafumo'
}
