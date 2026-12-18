import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from './api'
import { LogOutButton } from './LogOutButton'
import { useRefreshMe } from './me'
import { explain } from './messages'
import { Button } from './ui/Button'
import { Checkbox, Form, FormError } from './ui/Form'
import { Screen } from './ui/Screen'

export function ConsentScreen({ email }: { email: string }) {
  const [isAtLeast16, setIsAtLeast16] = useState(false)
  const [consentsToHealthData, setConsentsToHealthData] = useState(false)
  const [errors, setErrors] = useState<{ age?: string; health?: string }>({})
  const create = useMutation({ mutationFn: api.createAccount, onSuccess: useRefreshMe() })

  const submit = () => {
    setErrors({
      ...(!isAtLeast16 && { age: 'Zaznacz to pole, jeśli masz co najmniej 16 lat. Młodsze osoby nie mogą mieć konta.' }),
      ...(!consentsToHealthData && { health: 'Zaznacz zgodę, żeby korzystać z kalendarza.' }),
    })
    if (isAtLeast16 && consentsToHealthData) create.mutate({ isAtLeast16, consentsToHealthData })
  }

  return (
    <Screen title="Zanim zaczniesz">
      <p>
        Zakładasz konto dla adresu <strong>{email}</strong>.
      </p>
      <Form errors={errors} busy={create.isPending} onSubmit={submit}>
        <Checkbox checked={isAtLeast16} error={errors.age} onChange={setIsAtLeast16}>
          Mam co najmniej 16 lat.
        </Checkbox>
        <Checkbox checked={consentsToHealthData} error={errors.health} onChange={setConsentsToHealthData}>
          Zgadzam się na przetwarzanie danych o zdrowiu. W kalendarzu pojawiają się np. wizyty u lekarza.
        </Checkbox>
        {create.isError && <FormError>{explain(create.error)}</FormError>}
        <Button type="submit" busy={create.isPending}>
          Dalej
        </Button>
      </Form>
      <div className="more-actions">
        <LogOutButton />
      </div>
    </Screen>
  )
}
