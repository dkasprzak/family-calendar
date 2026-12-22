import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { api, type MyFamily, type Person } from './api'
import { refreshEvents } from './calendar/events'
import { refreshInviteStatuses } from './invite/inviteQueries'
import { meQuery } from './me'

/** Shows a saved person at once, even if loading the rest again fails. */
function rememberMember(client: QueryClient, familyId: string, saved: Person) {
  const update = (family: MyFamily): MyFamily => {
    if (family.id !== familyId) return family
    const isKnown = family.members.some(({ id }) => id === saved.id)
    return {
      ...family,
      members: isKnown
        ? family.members.map((member) => (member.id === saved.id ? saved : member))
        : [...family.members, saved],
    }
  }
  client.setQueryData(meQuery.queryKey, (me) => {
    if (me?.status !== 'ready') return me
    const [first, ...rest] = me.families
    const families: typeof me.families = [update(first), ...rest.map(update)]
    return { ...me, families }
  })
  void client.invalidateQueries(meQuery)
}

export function useAddMember(familyId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (member: { id: string; name: string }) => api.addMember(familyId, member),
    onSuccess: (saved) => {
      rememberMember(client, familyId, saved)
      // Somebody new has no Account, so they can be invited.
      refreshInviteStatuses(client)
    },
    // It may have worked even though its answer got lost; the Family itself knows.
    onError: () => void client.invalidateQueries(meQuery),
  })
}

export function useRenameMember(familyId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (renamed: Person) => api.renameMember(familyId, renamed),
    onSuccess: (_, renamed) => {
      rememberMember(client, familyId, renamed)
      // Events carry the names of the people they concern.
      refreshEvents(client)
    },
  })
}
