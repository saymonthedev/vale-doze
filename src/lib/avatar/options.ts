// Peças do truqueiro. O banco guarda só os nomes, então dá para acrescentar peça nova
// aqui sem migration. Nome desconhecido cai na primeira opção.

export const SKIN_TONES = {
  clara: { base: '#F6D3B3', shade: '#E3B48E' },
  rosada: { base: '#EFBE98', shade: '#D89C74' },
  morena: { base: '#D79A6B', shade: '#B97B4E' },
  parda: { base: '#B4764A', shade: '#955B34' },
  escura: { base: '#8A5533', shade: '#6D3F24' },
  retinta: { base: '#5E3925', shade: '#452718' },
} as const

export const HAIR_COLORS = {
  preto: '#1D1A1C',
  castanho: '#5A3521',
  acaju: '#8A3B1E',
  loiro: '#E0B04A',
  ruivo: '#C8592A',
  grisalho: '#9A9C98',
  branco: '#EDE8DC',
  azul: '#2F6DB5',
} as const

export const CLOTH_COLORS = {
  vermelho: { base: '#D8382B', dark: '#A8261C' },
  azul: { base: '#2F6DB5', dark: '#1F4F88' },
  amarelo: { base: '#F2C230', dark: '#C99712' },
  verde: { base: '#2E8B62', dark: '#1D6647' },
  laranja: { base: '#E8792B', dark: '#B95814' },
  roxo: { base: '#7A4E9E', dark: '#583477' },
  branco: { base: '#F4EEE0', dark: '#CFC3A8' },
  preto: { base: '#2B322E', dark: '#161B18' },
} as const

export const BACKGROUNDS = {
  feltro: '#2A7359',
  copas: '#C93A2C',
  azul: '#3B7CC4',
  amarelo: '#EBB72B',
  laranja: '#E07F3A',
  roxo: '#7E5AA6',
  rosa: '#D9788F',
  noite: '#33403A',
} as const

export const SUITS = ['paus', 'copas', 'espadas', 'ouros'] as const
export type Suit = (typeof SUITS)[number]

type Option = { value: string; label: string }
export type AvatarPart = { key: AvatarKey; label: string; options: readonly Option[]; swatches?: Record<string, string> }

export type AvatarKey =
  | 'sinal'
  | 'chapeu'
  | 'corchapeu'
  | 'cabelo'
  | 'corcabelo'
  | 'barba'
  | 'oculos'
  | 'extra'
  | 'pele'
  | 'camisa'
  | 'corcamisa'
  | 'fundo'
  | 'naipe'

export type Avatar = Record<AvatarKey, string>

const clothLabels: Option[] = [
  { value: 'vermelho', label: 'Vermelho' },
  { value: 'azul', label: 'Azul' },
  { value: 'amarelo', label: 'Amarelo' },
  { value: 'verde', label: 'Verde' },
  { value: 'laranja', label: 'Laranja' },
  { value: 'roxo', label: 'Roxo' },
  { value: 'branco', label: 'Branco' },
  { value: 'preto', label: 'Preto' },
]
const clothSwatches = Object.fromEntries(Object.entries(CLOTH_COLORS).map(([key, color]) => [key, color.base]))

export const AVATAR_PARTS: readonly AvatarPart[] = [
  {
    key: 'sinal',
    label: 'Sinal',
    options: [
      { value: 'tranquilo', label: 'Tranquilo' },
      { value: 'piscada', label: 'Piscada' },
      { value: 'sobrancelha', label: 'Sobrancelha' },
      { value: 'lingua', label: 'Língua' },
      { value: 'bochecha', label: 'Bochecha' },
      { value: 'beijo', label: 'Beijinho' },
      { value: 'blefe', label: 'Blefe' },
      { value: 'risada', label: 'Risada' },
      { value: 'bravo', label: 'Bravo' },
    ],
  },
  {
    key: 'chapeu',
    label: 'Chapéu',
    options: [
      { value: 'nenhum', label: 'Sem nada' },
      { value: 'palha', label: 'Palha' },
      { value: 'boiadeiro', label: 'Boiadeiro' },
      { value: 'bone', label: 'Boné' },
      { value: 'boina', label: 'Boina' },
      { value: 'lenco', label: 'Lenço' },
      { value: 'viseira', label: 'Viseira' },
      { value: 'gorro', label: 'Gorro' },
      { value: 'coroa', label: 'Coroa' },
    ],
  },
  { key: 'corchapeu', label: 'Cor do chapéu', options: clothLabels, swatches: clothSwatches },
  {
    key: 'cabelo',
    label: 'Cabelo',
    options: [
      { value: 'curto', label: 'Curto' },
      { value: 'topete', label: 'Topete' },
      { value: 'black', label: 'Black' },
      { value: 'cacheado', label: 'Cacheado' },
      { value: 'comprido', label: 'Comprido' },
      { value: 'coque', label: 'Coque' },
      { value: 'trancas', label: 'Tranças' },
      { value: 'chanel', label: 'Chanel' },
      { value: 'entradas', label: 'Entradas' },
      { value: 'careca', label: 'Careca' },
    ],
  },
  {
    key: 'corcabelo',
    label: 'Cor do cabelo',
    options: [
      { value: 'preto', label: 'Preto' },
      { value: 'castanho', label: 'Castanho' },
      { value: 'acaju', label: 'Acaju' },
      { value: 'loiro', label: 'Loiro' },
      { value: 'ruivo', label: 'Ruivo' },
      { value: 'grisalho', label: 'Grisalho' },
      { value: 'branco', label: 'Branco' },
      { value: 'azul', label: 'Azul' },
    ],
    swatches: HAIR_COLORS,
  },
  {
    key: 'barba',
    label: 'Barba',
    options: [
      { value: 'nenhuma', label: 'Sem barba' },
      { value: 'bigode', label: 'Bigode' },
      { value: 'bigodao', label: 'Bigodão' },
      { value: 'cavanhaque', label: 'Cavanhaque' },
      { value: 'cheia', label: 'Cheia' },
      { value: 'rala', label: 'Por fazer' },
    ],
  },
  {
    key: 'oculos',
    label: 'Óculos',
    options: [
      { value: 'nenhum', label: 'Sem óculos' },
      { value: 'escuros', label: 'Escuros' },
      { value: 'aviador', label: 'Aviador' },
      { value: 'redondo', label: 'Redondo' },
      { value: 'quadrado', label: 'De grau' },
    ],
  },
  {
    key: 'extra',
    label: 'Amuleto',
    options: [
      { value: 'nenhum', label: 'Sem nada' },
      { value: 'palito', label: 'Palito' },
      { value: 'arruda', label: 'Arruda' },
      { value: 'carta', label: 'Carta' },
      { value: 'brinco', label: 'Brinco' },
      { value: 'corrente', label: 'Corrente' },
    ],
  },
  {
    key: 'pele',
    label: 'Pele',
    options: [
      { value: 'clara', label: 'Clara' },
      { value: 'rosada', label: 'Rosada' },
      { value: 'morena', label: 'Morena' },
      { value: 'parda', label: 'Parda' },
      { value: 'escura', label: 'Escura' },
      { value: 'retinta', label: 'Retinta' },
    ],
    swatches: Object.fromEntries(Object.entries(SKIN_TONES).map(([key, tone]) => [key, tone.base])),
  },
  {
    key: 'camisa',
    label: 'Camisa',
    options: [
      { value: 'camiseta', label: 'Camiseta' },
      { value: 'xadrez', label: 'Xadrez' },
      { value: 'time', label: 'De time' },
      { value: 'regata', label: 'Regata' },
      { value: 'florida', label: 'Florida' },
      { value: 'colete', label: 'Colete' },
    ],
  },
  { key: 'corcamisa', label: 'Cor da camisa', options: clothLabels, swatches: clothSwatches },
  {
    key: 'fundo',
    label: 'Fundo',
    options: [
      { value: 'feltro', label: 'Feltro' },
      { value: 'copas', label: 'Copas' },
      { value: 'azul', label: 'Azul' },
      { value: 'amarelo', label: 'Amarelo' },
      { value: 'laranja', label: 'Laranja' },
      { value: 'roxo', label: 'Roxo' },
      { value: 'rosa', label: 'Rosa' },
      { value: 'noite', label: 'Noite' },
    ],
    swatches: BACKGROUNDS,
  },
  {
    key: 'naipe',
    label: 'Naipe',
    options: [
      { value: 'paus', label: 'Paus' },
      { value: 'copas', label: 'Copas' },
      { value: 'espadas', label: 'Espadas' },
      { value: 'ouros', label: 'Ouros' },
    ],
  },
]

const PARTS_BY_KEY = new Map(AVATAR_PARTS.map((part) => [part.key, part]))

export function avatarPart(key: AvatarKey) {
  return PARTS_BY_KEY.get(key)!
}

/** Gerador determinístico: a mesma semente dá sempre o mesmo truqueiro. */
function seededRandom(seed: string) {
  let state = 2166136261
  for (let index = 0; index < seed.length; index++) {
    state = Math.imul(state ^ seed.charCodeAt(index), 16777619)
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/** Sorteia um truqueiro. Sem semente, cada chamada dá um diferente. */
export function randomAvatar(seed: string = crypto.randomUUID()): Avatar {
  const random = seededRandom(seed)
  const pick = (values: readonly string[]) => values[Math.floor(random() * values.length)]
  const any = (key: AvatarKey) => pick(avatarPart(key).options.map((option) => option.value))
  // Metade das vezes sem o acessório, para os sorteados não ficarem todos carregados.
  const maybe = (key: AvatarKey, chance: number) => (random() < chance ? any(key) : avatarPart(key).options[0].value)

  const avatar: Avatar = {
    sinal: any('sinal'),
    chapeu: maybe('chapeu', 0.65),
    corchapeu: any('corchapeu'),
    cabelo: any('cabelo'),
    corcabelo: pick(['preto', 'preto', 'castanho', 'castanho', 'acaju', 'loiro', 'ruivo', 'grisalho', 'branco']),
    barba: 'nenhuma',
    oculos: maybe('oculos', 0.35),
    extra: maybe('extra', 0.45),
    pele: any('pele'),
    camisa: any('camisa'),
    corcamisa: any('corcamisa'),
    fundo: any('fundo'),
    naipe: any('naipe'),
  }
  if (!['comprido', 'coque', 'trancas', 'chanel'].includes(avatar.cabelo)) avatar.barba = maybe('barba', 0.6)
  // Camisa e fundo da mesma cor somem um no outro.
  if (avatar.fundo === avatar.corcamisa || (avatar.fundo === 'feltro' && avatar.corcamisa === 'verde')) {
    avatar.corcamisa = avatar.corcamisa === 'branco' ? 'preto' : 'branco'
  }
  return avatar
}

/** Completa e corrige o que veio do banco. Quem nunca montou o seu recebe um pelo id. */
export function resolveAvatar(saved: unknown, seed: string): Avatar {
  if (!saved || typeof saved !== 'object') return randomAvatar(seed)
  const parts = saved as Record<string, unknown>
  return Object.fromEntries(
    AVATAR_PARTS.map(({ key, options }) => [
      key,
      options.some((option) => option.value === parts[key]) ? parts[key] : options[0].value,
    ]),
  ) as Avatar
}
