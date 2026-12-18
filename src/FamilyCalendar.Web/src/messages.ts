import { ApiError } from './api'

/** Says in plain words why the API call failed; `known` explains the answers this call expects. */
export function explain(error: unknown, known: Partial<Record<number, string>> = {}): string {
  if (error instanceof ApiError) {
    const message = known[error.status]
    if (message) return message
    if (error.status === 429) return 'Za dużo prób. Odczekaj chwilę i spróbuj ponownie.'
  }
  return 'Coś poszło nie tak. Sprawdź internet i spróbuj ponownie.'
}
