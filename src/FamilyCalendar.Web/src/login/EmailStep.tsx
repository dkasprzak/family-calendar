import { useState } from 'react'
import { ApiError } from '../api'
import { explain } from '../messages'
import { Button } from '../ui/Button'
import { Field, Form, FormError } from '../ui/Form'
import { Screen } from '../ui/Screen'
import { loadPendingLogin, type PendingLogin } from './pendingLogin'
import { useSendLoginEmail } from './useSendLoginEmail'

type Props = {
  email: string
  onEmailChange: (email: string) => void
  onSent: (pending: PendingLogin) => void
}

const sendingProblems = {
  429: 'Za dużo prób. Otwórz link z ostatniej wiadomości albo spróbuj za godzinę.',
  503: 'Nie udało się wysłać wiadomości. Spróbuj ponownie za chwilę.',
}

const invalidEmailMessage = 'Wpisz swój e-mail, np. krysia@poczta.pl.'

export function EmailStep({ email, onEmailChange, onSent }: Props) {
  const [errors, setErrors] = useState<{ email?: string }>({})
  const send = useSendLoginEmail(onSent)

  const submit = () => {
    const address = email.trim()
    const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)
    setErrors(isValid ? {} : { email: invalidEmailMessage })
    if (!isValid) return send.reset()
    // Somebody who went back without changing anything already has a working code.
    const alreadySent = loadPendingLogin()
    if (alreadySent?.email === address) return onSent(alreadySent)
    send.mutate(address, {
      onError: (error) => {
        if (error instanceof ApiError && error.status === 400) setErrors({ email: invalidEmailMessage })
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
