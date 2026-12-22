import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { api } from '../api'
import { useRefreshMe } from '../me'
import { explain } from '../messages'
import { Button } from '../ui/Button'
import { FormError } from '../ui/Form'
import { Screen } from '../ui/Screen'
import { BrokenLink, InviteProblem } from './InviteScreen'
import { inviteFailure } from './inviteFailures'

/** Accepts an Invite the person already chose to accept, as soon as they have an Account. */
export function JoinScreen({ token, onDone }: { token: string; onDone: () => void }) {
  const refreshMe = useRefreshMe()
  const accept = useMutation({
    mutationFn: () => api.acceptInvite(token),
    onSuccess: async () => {
      await refreshMe()
      onDone()
    },
  })
  // Once, also when React runs effects twice: the person tapped "Dołącz" once.
  const started = useRef(false)
  const { mutate } = accept
  useEffect(() => {
    if (started.current) return
    started.current = true
    mutate()
  }, [mutate])

  const failure = inviteFailure(accept.error)
  if (failure?.kind === 'alreadyMember') {
    const { view } = failure
    return (
      <Screen key="member" title="Już jesteś w tej rodzinie">
        <p>Twoje konto należy już do rodziny {view.familyName}, więc nie dołączasz drugi raz.</p>
        <p>
          Zaproszenie dla osoby {view.memberName} nadal działa. Daj znać: <strong>{view.invitedBy}</strong>.
        </p>
        <Button onClick={onDone}>Przejdź do kalendarza</Button>
      </Screen>
    )
  }

  if (failure?.kind === 'closed') return <InviteProblem view={failure.view} action="Dalej" onAction={onDone} />

  if (failure?.kind === 'broken') return <BrokenLink action="Dalej" onAction={onDone} />

  if (accept.isError) {
    return (
      <Screen key="failed" title="Nie udało się dołączyć">
        <FormError>{explain(accept.error)}</FormError>
        <Button busy={accept.isPending} onClick={() => accept.mutate()}>
          Spróbuj ponownie
        </Button>
        <div className="more-actions">
          <Button kind="text" onClick={onDone}>
            Nie dołączaj
          </Button>
        </div>
      </Screen>
    )
  }

  return (
    <Screen key="joining" title="Dołączasz do rodziny">
      <p>Chwileczkę…</p>
    </Screen>
  )
}
