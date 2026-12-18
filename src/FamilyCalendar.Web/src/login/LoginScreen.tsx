import { useState } from 'react'
import { CodeStep } from './CodeStep'
import { EmailStep } from './EmailStep'
import { loadPendingLogin, savePendingLogin, type PendingLogin } from './pendingLogin'

export function LoginScreen() {
  const [pending, setPending] = useState(loadPendingLogin)
  const [email, setEmail] = useState(pending?.email ?? '')

  const remember = (sent: PendingLogin) => {
    savePendingLogin(sent)
    setPending(sent)
  }

  return pending ? (
    <CodeStep pending={pending} onSentAgain={remember} onChangeEmail={() => setPending(null)} />
  ) : (
    <EmailStep email={email} onEmailChange={setEmail} onSent={remember} />
  )
}
