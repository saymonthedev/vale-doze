import 'server-only'
import { PATIENCE_MS } from './patience'

const TICK_MS = 1_000
/** Esperas antes de cada nova tentativa, quando a conexão com o banco cai. */
const AGAIN_MS = [50, 250]

/**
 * O mesmo prazo do navegador, contado só com o servidor acordado. Quando alguém fecha a tela
 * no meio de um pedido, a hospedagem congela o servidor até o próximo acesso, às vezes minutos
 * depois. Um prazo de relógio venceria ao acordar, cortaria um pedido que ninguém espera mais e
 * encheria o registro de erros que não aconteceram com ninguém.
 *
 * Conexão que cai é tentada de novo na hora: costuma ser uma que ficou guardada e o outro lado já
 * tinha fechado. Do servidor só saem leituras e a sessão de quem navega, que podem se repetir.
 */
async function awakeFetch(input: RequestInfo | URL, init?: RequestInit) {
  const patience = new AbortController()
  let awake = 0
  const clock = setInterval(() => {
    awake += TICK_MS
    if (awake >= PATIENCE_MS) patience.abort()
  }, TICK_MS)
  const signal = init?.signal ? AbortSignal.any([init.signal, patience.signal]) : patience.signal
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        return await fetchWhole(input, { ...init, signal })
      } catch (error) {
        if (signal.aborted || attempt === AGAIN_MS.length) throw error
        await new Promise((resolve) => setTimeout(resolve, AGAIN_MS[attempt]))
      }
    }
  } finally {
    clearInterval(clock)
  }
}

/** Lê a resposta inteira antes de devolver, para o prazo e as novas tentativas valerem até o fim dela. */
async function fetchWhole(input: RequestInfo | URL, init: RequestInit) {
  const response = await fetch(input, init)
  const body = await response.arrayBuffer()
  return new Response(body.byteLength > 0 ? body : null, { status: response.status, statusText: response.statusText, headers: response.headers })
}

/** Opções dos clientes do Supabase no servidor: nenhum pedido fica sem hora para acabar. */
export const PATIENT_SERVER = { global: { fetch: awakeFetch } }
