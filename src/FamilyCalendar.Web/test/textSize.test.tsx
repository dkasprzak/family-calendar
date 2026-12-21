import { expect, test } from 'vitest'
import { cdp } from 'vitest/browser'
import { ready, startFakeApi } from './fakeApi'
import { openApp, type Screen } from './openApp'

/** The size of 1rem, which everything on the screen is measured in. */
const rootSize = () => parseFloat(getComputedStyle(document.documentElement).fontSize)

async function openSettings() {
  const screen = await openApp()
  await screen.getByRole('button', { name: 'Ustawienia' }).click()
  await expect.element(screen.getByRole('heading', { name: 'Ustawienia' })).toBeVisible()
  return screen
}

const size = (screen: Screen, name: string) => screen.getByRole('radio', { name, exact: true })

test('a chosen text size shows at once, before leaving the settings, and is saved for the account', async () => {
  const api = startFakeApi(ready)
  const screen = await openSettings()
  await expect.element(size(screen, 'Standardowa')).toBeChecked()
  expect(rootSize()).toBe(16)

  await size(screen, 'Duża').click()

  await expect.element(size(screen, 'Duża')).toBeChecked()
  await expect.poll(rootSize).toBeCloseTo(19.2)
  await expect.element(screen.getByRole('heading', { name: 'Ustawienia' })).toBeVisible()
  await expect.poll(() => api.textSizeRequests).toEqual([{ textSize: 'large' }])
})

test.for([
  ['small', 14],
  ['standard', 16],
  ['large', 19.2],
  ['extraLarge', 23.2],
] as const)('an account with the %s text size sees it from the start', async ([textSize, pixels]) => {
  startFakeApi({ ...ready, textSize })
  const screen = await openApp()

  await expect.element(screen.getByRole('heading', { name: 'Nowakowie' })).toBeVisible()
  expect(rootSize()).toBeCloseTo(pixels)
})

test('a size that could not be saved goes back to the one before', async () => {
  const api = startFakeApi(ready)
  api.failures['/api/account/text-size'] = 503
  const screen = await openSettings()

  await size(screen, 'Bardzo duża').click()

  await expect.element(screen.getByRole('alert')).toHaveTextContent(
    'Nie udało się zmienić rozmiaru tekstu. Sprawdź internet i spróbuj ponownie.',
  )
  await expect.element(size(screen, 'Standardowa')).toBeChecked()
  expect(rootSize()).toBe(16)
})

test('a quick second choice wins, even after the first one could not be saved', async () => {
  const api = startFakeApi(ready)
  let release = () => {}
  const hold = () => (api.textSizesHeldBy = new Promise((resolve) => (release = resolve)))
  hold()
  api.failures['/api/account/text-size'] = 503
  const screen = await openSettings()

  await size(screen, 'Duża').click()
  await expect.poll(() => api.textSizeRequests).toHaveLength(1)
  await size(screen, 'Bardzo duża').click()
  delete api.failures['/api/account/text-size']
  const releaseFirst = release
  hold()
  releaseFirst()
  // The first one has failed and the second is on its way; time for anything that would load the Account again.
  await expect.poll(() => api.textSizeRequests).toHaveLength(2)
  await new Promise((resolve) => setTimeout(resolve, 200))
  release()

  await expect.poll(rootSize).toBeCloseTo(23.2)
  await expect.element(size(screen, 'Bardzo duża')).toBeChecked()
})

test('after logging out the text has the size set on the phone again', async () => {
  startFakeApi({ ...ready, textSize: 'extraLarge' })
  const screen = await openSettings()
  expect(rootSize()).toBeCloseTo(23.2)

  await screen.getByRole('button', { name: 'Wyloguj się' }).click()

  await expect.element(screen.getByLabelText('Twój e-mail')).toBeVisible()
  expect(rootSize()).toBe(16)
})

test('the chosen size multiplies the text size set on the phone', async () => {
  // As the phone tells the browser through <meta name="text-scale">: 20 px instead of 16.
  await cdp().send('Page.setFontSizes', { fontSizes: { standard: 20 } })
  try {
    startFakeApi({ ...ready, textSize: 'large' })
    const screen = await openApp()

    await expect.element(screen.getByRole('heading', { name: 'Nowakowie' })).toBeVisible()
    expect(rootSize()).toBeCloseTo(24)
  } finally {
    await cdp().send('Page.setFontSizes', { fontSizes: { standard: 16 } })
  }
})
