import { useSyncExternalStore } from 'react'
import { todayInWarsaw } from './dates'

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000)
  // Timers sleep with the phone; coming back to the app must not show yesterday.
  document.addEventListener('visibilitychange', onChange)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onChange)
  }
}

/** Today's date, which changes at midnight even if the app stays open. */
export const useToday = () => useSyncExternalStore(subscribe, todayInWarsaw)
