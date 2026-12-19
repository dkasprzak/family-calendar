import type { UseQueryResult } from '@tanstack/react-query'
import { Button } from '../ui/Button'

/** Says that events are missing, so that nobody takes an unloaded calendar for an empty one. */
export function LoadError({ queries }: { queries: UseQueryResult<unknown>[] }) {
  const failed = queries.filter((query) => query.isLoadingError || (query.isPaused && (query.isPending || query.isPlaceholderData)))
  if (failed.length === 0) return null

  return (
    <div className="load-error" role="alert">
      <p className="error">Nie udało się wczytać wydarzeń. Sprawdź internet.</p>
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
