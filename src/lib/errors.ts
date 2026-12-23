type DatabaseError = { message?: string; hint?: string | null; code?: string } | null | undefined

/** As funções do banco já respondem em português. O resto vira uma frase que diz o que fazer. */
export function errorMessage(error: unknown, fallback = 'Não deu certo. Tente de novo.') {
  const candidate = error as DatabaseError
  if (!candidate) return fallback
  if (isOffline(candidate)) return 'Sem conexão. Confira a internet e tente de novo.'
  // P0001 e PTxxx são erros escritos por nós; 42501 também, quando vem com dica.
  if (candidate.code === 'P0001' || candidate.code?.startsWith('PT') || (candidate.code === '42501' && candidate.hint)) {
    return candidate.message || fallback
  }
  if (candidate.code === '42501') return candidate.message?.endsWith('.') ? candidate.message : fallback
  return fallback
}

export function errorHint(error: unknown) {
  return (error as DatabaseError)?.hint ?? null
}

export function isOffline(error: unknown) {
  const message = (error as DatabaseError)?.message ?? ''
  return /failed to fetch|networkerror|load failed|fetch failed|network request failed|aborted|time(?:d )?out/i.test(message)
}
