import 'server-only'
import { io } from 'next/cache'

/** A hora em que a página foi pedida. Serve para "hoje", "ontem" e os filtros de período. */
export async function requestTime() {
  await io()
  return Date.now()
}
