import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'

/** Who in a Family has no Account yet, and until when their link works. */
export const inviteStatusesQuery = (familyId: string) =>
  queryOptions({ queryKey: ['inviteStatuses', familyId], queryFn: () => api.inviteStatuses(familyId) })

/** Call after anything that changes who in a Family could be invited. */
export const refreshInviteStatuses = (client: ReturnType<typeof useQueryClient>) =>
  void client.invalidateQueries({ queryKey: ['inviteStatuses'] })

export function useCreateInvite(familyId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (memberId: string) => api.createInvite(familyId, memberId),
    // A failed attempt may have revoked the link before, so the list is asked for again either way.
    onSettled: () => refreshInviteStatuses(client),
  })
}

export function useRevokeInvite(familyId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (memberId: string) => api.revokeInvite(familyId, memberId),
    onSettled: () => refreshInviteStatuses(client),
  })
}
