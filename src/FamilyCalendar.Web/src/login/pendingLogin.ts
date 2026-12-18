/** A login email on its way. Kept on the device, because the phone may close the app while its owner reads mail. */
export type PendingLogin = { loginId: string; email: string; sentAt: number }

const key = 'pendingLogin'
const lifetime = 10 * 60 * 1000

export function loadPendingLogin(): PendingLogin | null {
  try {
    const pending = JSON.parse(localStorage.getItem(key) ?? 'null') as PendingLogin | null
    if (pending && Date.now() - pending.sentAt < lifetime) return pending
  } catch {
    // Damaged data is as good as none.
  }
  forgetPendingLogin()
  return null
}

export const savePendingLogin = (pending: PendingLogin) => localStorage.setItem(key, JSON.stringify(pending))

export const forgetPendingLogin = () => localStorage.removeItem(key)
