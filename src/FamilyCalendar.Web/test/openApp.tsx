import type { Locator } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import { AppRoot } from '../src/AppRoot'

export type Screen = Awaited<ReturnType<typeof openApp>>

export const dayPlan = (screen: Screen) => screen.getByRole('region', { name: 'Plan dnia' })

/** The colors of the dots somebody sees inside an element, in order. */
export const dotColors = (within: Locator) =>
  [...within.element().querySelectorAll('*')]
    .filter((element) => !element.textContent && getComputedStyle(element).borderRadius === '50%')
    .map((element) => getComputedStyle(element).backgroundColor)

/** Opens the whole app at an address, as a fresh start of the browser tab would. */
export async function openApp(path = '/') {
  history.replaceState(null, '', path)
  return await render(<AppRoot />)
}
