import 'server-only'
import { PATIENCE_MS } from './patience'

const TICK_MS = 1_000

/**
 * O mesmo prazo do navegador, contado só com o servidor acordado. Quando alguém fecha a tela
 * no meio de um pedido, a hospedagem congela o servidor até o próximo acesso, às vezes minutos
 * depois. Um prazo de relógio venceria ao acordar, cortaria um pedido que ninguém espera mais e
 * encheria o registro de erros que não aconteceram com ninguém.
 */
async function awakeFetch(input: RequestInfo | URL, init?: RequestInit) {
  const patience = new AbortController()
  let awake = 0
  const clock = setInterval(() => {
    awake += TICK_MS
    if (awake >= PATIENCE_MS) patience.abort()
  }, TICK_MS)
  try {
    const signal = init?.signal ? AbortSignal.any([init.signal, patience.signal]) : patience.signal
    const response = await fetch(input, { ...init, signal })
    // Lê a resposta inteira aqui, para o prazo valer até o fim dela.
    const body = await response.arrayBuffer()
    return new Response(body.byteLength > 0 ? body : null, { status: response.status, statusText: response.statusText, headers: response.headers })
  } finally {
    clearInterval(clock)
  }
}

/** Opções dos clientes do Supabase no servidor: nenhum pedido fica sem hora para acabar. */
export const PATIENT_SERVER = { global: { fetch: awakeFetch } }
