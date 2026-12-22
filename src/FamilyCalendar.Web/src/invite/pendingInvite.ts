import { useCallback, useState } from 'react'

/**
 * An Invite the person chose to accept before they had an Account. Kept on the device through logging in, but only
 * as long as that takes: on a shared phone, the next person to log in must not join as somebody else.
 */
type PendingInvite = { token: string; savedAt: number }

const key = 'pendingInvite'
const lifetime = 60 * 60 * 1000

function load(): string | null {
  try {
    const pending = JSON.parse(localStorage.getItem(key) ?? 'null') as PendingInvite | null
    if (pending && Date.now() - pending.savedAt < lifetime) return pending.token
  } catch {
    // Damaged data is as good as none.
  }
  localStorage.removeItem(key)
  return null
}

/** The token of the Invite chosen on its screen, to accept once the person has an Account. */
export function usePendingInvite() {
  const [token, setToken] = useState(load)
  const save = useCallback((chosen: string) => {
    localStorage.setItem(key, JSON.stringify({ token: chosen, savedAt: Date.now() } satisfies PendingInvite))
    setToken(chosen)
  }, [])
  const forget = useCallback(() => {
    localStorage.removeItem(key)
    setToken(null)
  }, [])
  return { token, save, forget }
}
