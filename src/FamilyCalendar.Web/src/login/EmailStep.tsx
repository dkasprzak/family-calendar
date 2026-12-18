import { useState } from 'react'
import { ApiError } from '../api'
import { explain } from '../messages'
import { Button } from '../ui/Button'
import { Field, Form, FormError } from '../ui/Form'
import { Screen } from '../ui/Screen'
import type { PendingLogin } from './pendingLogin'
import { sendingProblems, useSendLoginEmail } from './useSendLoginEmail'

type Props = {
  email: string
  onEmailChange: (email: string) => void
  onSent: (pending: PendingLogin) => void
}

const wrongEmail = 'Wpisz swój e-mail, np. krysia@poczta.pl.'

export function EmailStep({ email, onEmailChange, onSent }: Props) {
  const [errors, setErrors] = useState<{ email?: string }>({})
  const send = useSendLoginEmail(onSent)

  const submit = () => {
    const address = email.trim()
    const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)
    setErrors(isValid ? {} : { email: wrongEmail })
    if (!isValid) return send.reset()
    send.mutate(address, {
      onError: (error) => {
        if (error instanceof ApiError && error.status === 400) setErrors({ email: wrongEmail })
      },
    })
  }

  return (
    <Screen title="Zaloguj się">
      <p>Wyślemy Ci e-mail z kodem. Hasło nie jest potrzebne.</p>
      <Form errors={errors} busy={send.isPending} onSubmit={submit}>
        <Field
          label="Twój e-mail"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          value={email}
          error={errors.email}
          onChange={onEmailChange}
        />
        {send.isError && !errors.email && <FormError>{explain(send.error, sendingProblems)}</FormError>}
        <Button type="submit" busy={send.isPending}>
          Wyślij kod
        </Button>
      </Form>
    </Screen>
  )
}
