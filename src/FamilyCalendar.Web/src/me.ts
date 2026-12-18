import { MutationCache, QueryClient, queryOptions, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from './api'

export const meQuery = queryOptions({ queryKey: ['me'], queryFn: api.me })

/** Call after anything that changes who is logged in or what they still have to do. */
export function useRefreshMe() {
  const client = useQueryClient()
  return () => client.invalidateQueries(meQuery)
}

export function createQueryClient() {
  const client: QueryClient = new QueryClient({
    defaultOptions: {
      // Being told "no" will not change by asking again; a lost connection might.
      queries: { retry: (count, error) => !(error instanceof ApiError) && count < 2 },
    },
    mutationCache: new MutationCache({
      onError: (error) => {
        if (error instanceof ApiError && error.status === 401) return client.invalidateQueries(meQuery)
      },
    }),
  })
  return client
}
