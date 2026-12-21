import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import { Icon } from './calendar/Icon'
import { explain } from './messages'
import { Button } from './ui/Button'
import { FormError } from './ui/Form'

export function LogOutButton() {
  const client = useQueryClient()
  const logOut = useMutation({
    mutationFn: api.logOut,
    // Forgets everything loaded for this person, not only who they are.
    onSuccess: () => client.resetQueries(),
  })

  return (
    <>
      <Button kind="text" busy={logOut.isPending} onClick={() => logOut.mutate()}>
        <Icon shape="logOut" />
        Wyloguj się
      </Button>
      {logOut.isError && <FormError>{explain(logOut.error)}</FormError>}
    </>
  )
}
