import type { UseQueryResult } from '@tanstack/react-query'
import { Button } from '../ui/Button'

type Props = {
  queries: UseQueryResult<unknown>[]
  /** What is missing. */
  message?: string
}

/** Says that something is missing, so that nobody takes what did not load for nothing at all. */
export function LoadError({ queries, message = 'Nie udało się wczytać wydarzeń. Sprawdź internet.' }: Props) {
  const failed = queries.filter((query) => query.isLoadingError || (query.isPaused && (query.isPending || query.isPlaceholderData)))
  if (failed.length === 0) return null

  return (
    <div className="load-error" role="alert">
      <p className="error">{message}</p>
      <Button
        kind="text"
        busy={failed.some((query) => query.isFetching)}
        onClick={() => failed.forEach((query) => void query.refetch())}
      >
        Spróbuj ponownie
      </Button>
    </div>
  )
}
