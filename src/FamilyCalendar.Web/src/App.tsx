import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { hasAccount } from './api'
import { CalendarScreen } from './calendar/CalendarScreen'
import { forgetEvents } from './calendar/events'
import { ConsentScreen } from './ConsentScreen'
import { CreateFamilyScreen } from './CreateFamilyScreen'
import { LinkScreen } from './login/LinkScreen'
import { LoginScreen } from './login/LoginScreen'
import { meQuery } from './me'
import { useTextSizeOnScreen } from './textSize'
import { Button } from './ui/Button'
import { Screen } from './ui/Screen'

const readLinkToken = () => (location.pathname === '/login/link' ? location.hash.slice(1) : null)

export function App() {
  const [linkToken, setLinkToken] = useState(readLinkToken)
  const me = useQuery(meQuery)
  const client = useQueryClient()
  const isLoggedOut = me.data?.status === 'loggedOut'
  useEffect(() => {
    if (isLoggedOut) forgetEvents(client)
  }, [isLoggedOut, client])
  useTextSizeOnScreen(hasAccount(me.data) ? me.data.textSize : undefined)

  if (linkToken !== null) {
    const leave = () => {
      history.replaceState(null, '', '/')
      setLinkToken(null)
    }
    return <LinkScreen token={linkToken} isLoggedIn={me.data !== undefined && me.data.status !== 'loggedOut'} onDone={leave} />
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
