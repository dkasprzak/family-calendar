import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../api'
import { useRefreshMe } from '../me'
import { explain } from '../messages'
import { Button } from '../ui/Button'
import { Field, Form, FormError } from '../ui/Form'
import { Screen } from '../ui/Screen'
import { forgetPendingLogin, type PendingLogin } from './pendingLogin'
import { useSendLoginEmail } from './useSendLoginEmail'

type Props = {
  pending: PendingLogin
  onSentAgain: (pending: PendingLogin) => void
  onChangeEmail: () => void
}

const sendingProblems = {
  429: 'Za dużo prób. Użyj kodu z ostatniej wiadomości albo spróbuj za godzinę.',
  503: 'Nie udało się wysłać wiadomości. Spróbuj ponownie za chwilę.',
}

export function CodeStep({ pending, onSentAgain, onChangeEmail }: Props) {
  const refreshMe = useRefreshMe()
  const [code, setCode] = useState('')
  const [errors, setErrors] = useState<{ code?: string }>({})

  const enter = useMutation({
    mutationFn: (digits: string) => api.enterCode(pending.loginId, digits),
    onSuccess: () => {
      forgetPendingLogin()
      return refreshMe()
    },
    onError: (error) =>
      setErrors({
        code: explain(error, {
          400: 'To nie ten kod. Sprawdź go w najnowszej wiadomości.',
          410: 'Ten kod już nie działa. Wyślij nowy.',
        }),
      }),
  })
  const sendAgain = useSendLoginEmail((sent) => {
    setCode('')
    setErrors({})
    onSentAgain(sent)
  })

  const submit = () => {
    const digits = code.replace(/\D/g, '')
    if (digits.length !== 6) return setErrors({ code: 'Wpisz 6 cyfr z wiadomości.' })
    setErrors({})
    enter.mutate(digits)
  }

  return (
    <Screen title="Wpisz kod">
      <p>
        Wysłaliśmy wiadomość na adres <strong>{pending.email}</strong>. Wpisz kod albo otwórz link, który w niej jest.
      </p>
      <Form errors={errors} busy={enter.isPending} onSubmit={submit}>
        <Field
          label="Kod z e-maila"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          error={errors.code}
          onChange={setCode}
        />
        <Button type="submit" busy={enter.isPending}>
          Zaloguj się
        </Button>
      </Form>
      <div className="more-actions">
        <p role="status">{sendAgain.isSuccess && 'Wysłaliśmy nowy kod. Poprzednia wiadomość jest już niepotrzebna.'}</p>
        {sendAgain.isError && <FormError>{explain(sendAgain.error, sendingProblems)}</FormError>}
        <p>Nie ma wiadomości? Sprawdź też folder Spam.</p>
        <Button kind="text" busy={sendAgain.isPending} onClick={() => sendAgain.mutate(pending.email)}>
          Wyślij nowy kod
        </Button>
        <Button kind="text" onClick={onChangeEmail}>
          Zmień e-mail
        </Button>
      </div>
    </Screen>
  )
}
