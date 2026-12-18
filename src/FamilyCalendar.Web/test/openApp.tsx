import { render } from 'vitest-browser-react'
import { AppRoot } from '../src/AppRoot'

/** Opens the whole app at an address, as a fresh start of the browser tab would. */
export async function openApp(path = '/') {
  history.replaceState(null, '', path)
  return await render(<AppRoot />)
}
