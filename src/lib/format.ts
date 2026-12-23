// Datas e números em português. O fuso é o mesmo que o banco usa para separar os dias.
export const TIME_ZONE = 'America/Sao_Paulo'

const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
const clock = new Intl.DateTimeFormat('pt-BR', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' })
const shortDay = new Intl.DateTimeFormat('pt-BR', { timeZone: TIME_ZONE, day: 'numeric', month: 'short' })
const longDay = new Intl.DateTimeFormat('pt-BR', { timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long' })
const longDayYear = new Intl.DateTimeFormat('pt-BR', { timeZone: TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' })
const number = new Intl.NumberFormat('pt-BR')
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

/** Dia no calendário de São Paulo, como AAAA-MM-DD. */
export function dayOf(date: string | number | Date) {
  return dayKey.format(new Date(date))
}

export function formatTime(date: string) {
  return clock.format(new Date(date))
}

/** "hoje, 21:40", "ontem, 22:10", "12 de dez., 20:05" */
export function formatWhen(date: string, now: number = Date.now()) {
  const day = dayOf(date)
  if (day === dayOf(now)) return `hoje, ${formatTime(date)}`
  if (day === dayOf(now - 86_400_000)) return `ontem, ${formatTime(date)}`
  return `${shortDay.format(new Date(date))}, ${formatTime(date)}`
}

/** Título de um dia na lista: "Hoje", "Ontem", "Sábado, 12 de dezembro" */
export function formatDayTitle(day: string, now: number = Date.now()) {
  if (day === dayOf(now)) return 'Hoje'
  if (day === dayOf(now - 86_400_000)) return 'Ontem'
  const date = new Date(`${day}T12:00:00-03:00`)
  const text = day.slice(0, 4) === dayOf(now).slice(0, 4) ? longDay.format(date) : longDayYear.format(date)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function formatDayShort(day: string) {
  return shortDay.format(new Date(`${day}T12:00:00-03:00`)).replace('.', '').replace(' de ', ' ')
}

export function formatDate(date: string) {
  return longDayYear.format(new Date(date))
}

export function formatDuration(seconds: number) {
  const minutes = Math.round(seconds / 60)
  if (minutes < 1) return '1 min'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours}h${String(rest).padStart(2, '0')}` : `${hours}h`
}

export function formatNumber(value: number) {
  return number.format(value)
}

export function formatPercent(value: number) {
  return `${decimal.format(value)}%`
}

export function plural(count: number, one: string, many: string) {
  return `${formatNumber(count)} ${count === 1 ? one : many}`
}

/** O apelido como se fala na mesa: "Ana Paula Ferreira" vira "Ana Paula", "Vô Chico" fica inteiro. */
export function shortName(name: string) {
  const words = name.trim().split(/\s+/)
  if (words.join(' ').length <= 10 || words.length === 1) return words.join(' ')
  return words[0].length <= 4 ? `${words[0]} ${words[1]}` : words[0]
}

/** "Zé e Tião" */
export function duoNames(players: { display_name: string }[], short = false) {
  return players.map((player) => (short ? shortName(player.display_name) : player.display_name)).join(' e ')
}
