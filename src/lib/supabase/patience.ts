/** Sem resposta neste tempo, a tela avisa e oferece tentar de novo, em vez de girar para sempre. */
export const PATIENCE_MS = 12_000
/** Foto em internet ruim leva mais. */
const UPLOAD_PATIENCE_MS = 60_000

export function patientFetch(input: RequestInfo | URL, init?: RequestInit) {
  if (init?.signal) return fetch(input, init)
  const upload = init?.body instanceof Blob || init?.body instanceof FormData
  return fetch(input, {
    ...init,
    // Apagar vai até o fim mesmo se a pessoa fechar o app na hora. Sem isso, a foto de um grupo
    // excluído continuava no ar.
    keepalive: init?.method === 'DELETE',
    signal: AbortSignal.timeout(upload ? UPLOAD_PATIENCE_MS : PATIENCE_MS),
  })
}

/** Opções dos clientes do Supabase no navegador: nenhum pedido fica sem hora para acabar. */
export const PATIENT = {
  // Nas consultas, o limite é o da própria biblioteca, que assim sabe que foi desistência e não insiste.
  db: { timeout: PATIENCE_MS },
  global: { fetch: patientFetch },
}
