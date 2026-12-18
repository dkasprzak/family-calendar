import { useMutation } from '@tanstack/react-query'
import { api, ApiError } from '../api'
import { useRefreshMe } from '../me'
import { explain } from '../messages'
import { Button } from '../ui/Button'
import { FormError } from '../ui/Form'
import { Screen } from '../ui/Screen'
import { forgetPendingLogin } from './pendingLogin'

type Props = {
  token: string
  isLoggedIn: boolean
  onDone: () => void
}

const isUsedUp = (error: unknown) => error instanceof ApiError && error.status === 410

/** Waits for a tap: mail scanners open links on their own and would use up this one. */
export function LinkScreen({ token, isLoggedIn, onDone }: Props) {
  const refreshMe = useRefreshMe()
  const open = useMutation({
    mutationFn: () => api.openLink(token),
    onSuccess: async () => {
      forgetPendingLogin()
      await refreshMe()
      onDone()
    },
    onError: (error) => {
      // An old email is a fine way back into the app on a device that is still logged in.
      if (isUsedUp(error) && isLoggedIn) onDone()
    },
  })

  if (isUsedUp(open.error)) {
    return (
      <Screen key="used" title="Ten link już nie działa">
        <p>Każdy link działa tylko raz i przez 10 minut. Wyślemy Ci nowy.</p>
        <Button onClick={onDone}>Zaloguj się od nowa</Button>
      </Screen>
    )
  }

  return (
    <Screen key="open" title="Kalendarz rodzinny">
      <p>Jeszcze jedno dotknięcie i gotowe.</p>
      {open.isError && <FormError>{explain(open.error)}</FormError>}
      <Button busy={open.isPending} onClick={() => open.mutate()}>
        Zaloguj się
      </Button>
    </Screen>
  )
}
