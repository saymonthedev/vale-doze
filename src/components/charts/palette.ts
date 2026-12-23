// Cores dos gráficos, conferidas contra o fundo escuro do feltro (faixa de luminosidade,
// contraste e separação para daltonismo). A ordem importa: é ela que garante a separação
// entre vizinhas. Do sexto em diante não se inventa cor: entra o cinza de "outros".
export const SERIES = ['#c8920d', '#4a90e2', '#e9584a', '#22a68f', '#c273dc'] as const
export const OTHERS = '#6f8f82'

/** As duas duplas de uma partida, na cor em que aparecem no placar. */
export const SIDE_COLOR = { A: '#ef5a48', B: '#fbf7ec' } as const

export const WIN = '#d9a016'
export const LOSS = '#5f8074'

export const GRID = 'rgb(251 247 236 / 0.1)'
export const BASELINE = 'rgb(251 247 236 / 0.28)'
export const SURFACE = 'var(--color-felt-850)'
