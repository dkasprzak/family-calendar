import { useState } from 'react'
import { CodeStep } from './CodeStep'
import { EmailStep } from './EmailStep'
import { forgetPendingLogin, loadPendingLogin, savePendingLogin, type PendingLogin } from './pendingLogin'

export function LoginScreen() {
  const [pending, setPending] = useState(loadPendingLogin)
  const [email, setEmail] = useState(pending?.email ?? '')

  const remember = (sent: PendingLogin) => {
    savePendingLogin(sent)
    setPending(sent)
  }

  if (!pending) return <EmailStep email={email} onEmailChange={setEmail} onSent={remember} />

  const changeEmail = () => {
    forgetPendingLogin()
    setPending(null)
  }
  return <CodeStep pending={pending} onSentAgain={remember} onChangeEmail={changeEmail} />
}
