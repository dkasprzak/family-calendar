import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { hasAccount } from './api'
import { CalendarScreen } from './calendar/CalendarScreen'
import { forgetEvents } from './calendar/events'
import { ConsentScreen } from './ConsentScreen'
import { CreateFamilyScreen } from './CreateFamilyScreen'
import { InviteScreen } from './invite/InviteScreen'
import { forgetPendingInvite, loadPendingInvite, savePendingInvite } from './invite/invites'
import { JoinScreen } from './invite/JoinScreen'
import { LinkScreen } from './login/LinkScreen'
import { LoginScreen } from './login/LoginScreen'
import { meQuery } from './me'
import { useTextSizeOnScreen } from './textSize'
import { Button } from './ui/Button'
import { Screen } from './ui/Screen'

const readLinkToken = () => (location.pathname === '/login/link' ? location.hash.slice(1) : null)
const readInviteToken = () => (location.pathname === '/invite' ? location.hash.slice(1) : null)

export function App() {
  const [linkToken, setLinkToken] = useState(readLinkToken)
  const [inviteToken, setInviteToken] = useState(readInviteToken)
  // Chosen on the Invite's screen, and accepted once the person has an Account.
  const [pendingInvite, setPendingInvite] = useState(loadPendingInvite)
  const me = useQuery(meQuery)
  const client = useQueryClient()
  const isLoggedOut = me.data?.status === 'loggedOut'
  useEffect(() => {
    if (isLoggedOut) forgetEvents(client)
  }, [isLoggedOut, client])
  // Somebody who leaves takes their Invite with them: the next person on this phone must not join with it.
  const wasLoggedIn = useRef(false)
  useEffect(() => {
    if (isLoggedOut && wasLoggedIn.current) {
      forgetPendingInvite()
      setPendingInvite(null)
    }
    if (me.data) wasLoggedIn.current = !isLoggedOut
  }, [isLoggedOut, me.data])
  useTextSizeOnScreen(hasAccount(me.data) ? me.data.textSize : undefined)

  if (linkToken !== null) {
    const leave = () => {
      history.replaceState(null, '', '/')
      setLinkToken(null)
    }
    return <LinkScreen token={linkToken} isLoggedIn={me.data !== undefined && me.data.status !== 'loggedOut'} onDone={leave} />
  }

  if (inviteToken !== null) {
    const leave = () => {
      history.replaceState(null, '', '/')
      setInviteToken(null)
    }
    const join = () => {
      savePendingInvite(inviteToken)
      setPendingInvite(inviteToken)
      leave()
    }
    return <InviteScreen token={inviteToken} onJoin={join} onLeave={leave} />
  }

  if (me.data === undefined) {
    return me.isError ? (
      <Screen title="Nie udało się połączyć">
        <p>Sprawdź, czy telefon ma internet.</p>
        <Button busy={me.isFetching} onClick={() => me.refetch()}>
          Spróbuj ponownie
        </Button>
      </Screen>
    ) : null
  }

  if (pendingInvite !== null && hasAccount(me.data)) {
    const done = () => {
      forgetPendingInvite()
      setPendingInvite(null)
    }
    return <JoinScreen token={pendingInvite} onDone={done} />
  }

  switch (me.data.status) {
    case 'loggedOut':
      return <LoginScreen />
    case 'consentNeeded':
      return <ConsentScreen email={me.data.email} />
    case 'familyNeeded':
      return <CreateFamilyScreen />
    case 'ready':
      return <CalendarScreen families={me.data.families} email={me.data.email} textSize={me.data.textSize} />
  }
}
