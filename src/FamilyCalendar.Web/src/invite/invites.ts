import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, ApiError, type InviteView } from '../api'

/**
 * An Invite the person chose to accept before they had an Account. Kept on the device through logging in, but only
 * as long as that takes: on a shared phone, the next person to log in must not join as somebody else.
 */
type PendingInvite = { token: string; savedAt: number }

const key = 'pendingInvite'
const lifetime = 60 * 60 * 1000

export function loadPendingInvite(): string | null {
  try {
    const pending = JSON.parse(localStorage.getItem(key) ?? 'null') as PendingInvite | null
    if (pending && Date.now() - pending.savedAt < lifetime) return pending.token
  } catch {
    // Damaged data is as good as none.
  }
  forgetPendingInvite()
  return null
}

export const savePendingInvite = (token: string) =>
  localStorage.setItem(key, JSON.stringify({ token, savedAt: Date.now() } satisfies PendingInvite))

export const forgetPendingInvite = () => localStorage.removeItem(key)

/** The InviteView an accepting failed with, if it says why. */
export const inviteIn = (error: unknown): InviteView | undefined =>
  error instanceof ApiError && (error.status === 409 || error.status === 410) ? (error.body as InviteView) : undefined

/** Who in a Family has no Account yet, and until when their link works. */
export const invitableQuery = (familyId: string) =>
  queryOptions({ queryKey: ['invitable', familyId], queryFn: () => api.invitable(familyId) })

/** Call after anything that changes who in a Family could be invited. */
export const refreshInvitable = (client: ReturnType<typeof useQueryClient>) =>
  void client.invalidateQueries({ queryKey: ['invitable'] })

export function useCreateInvite(familyId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (memberId: string) => api.createInvite(familyId, memberId),
    // A failed attempt may have revoked the link before, so the list is asked for again either way.
    onSettled: () => refreshInvitable(client),
  })
}

export function useRevokeInvite(familyId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (memberId: string) => api.revokeInvite(familyId, memberId),
    onSettled: () => refreshInvitable(client),
  })
}
