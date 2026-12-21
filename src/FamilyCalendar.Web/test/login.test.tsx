import { expect, test } from 'vitest'
import { consentNeeded, familyNeeded, loggedOut, ready, startFakeApi } from './fakeApi'
import { openApp } from './openApp'

test('a new person gets from their email to an empty calendar', async () => {
  const api = startFakeApi(loggedOut)
  const screen = await openApp()

  await screen.getByLabelText('Twój e-mail').fill('krysia@example.com')
  await screen.getByRole('button', { name: 'Wyślij kod' }).click()

  await expect.element(screen.getByText('krysia@example.com')).toBeVisible()
  expect(api.sentTo).toEqual(['krysia@example.com'])
  await screen.getByLabelText('Kod z e-maila').fill('123 456')
  await screen.getByRole('button', { name: 'Zaloguj się' }).click()

  await screen.getByRole('checkbox', { name: /co najmniej 16 lat/ }).click()
  await screen.getByRole('checkbox', { name: /o zdrowiu/ }).click()
  await screen.getByRole('button', { name: 'Dalej' }).click()

  await screen.getByLabelText('Nazwa rodziny').fill('Nowakowie')
  await screen.getByLabelText('Twoje imię').fill('Krysia')
  await screen.getByRole('button', { name: 'Załóż rodzinę' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Nowakowie' })).toBeVisible()
  await expect.element(screen.getByText(/pierwsze wydarzenie/)).toBeVisible()
})

test('somebody already logged in sees the calendar right away', async () => {
  startFakeApi(ready)
  const screen = await openApp()

  await expect.element(screen.getByRole('heading', { name: 'Nowakowie' })).toBeVisible()
})

test('logging out leads back to the login screen', async () => {
  startFakeApi(ready)
  const screen = await openApp()

  await screen.getByRole('button', { name: 'Ustawienia' }).click()
  await screen.getByRole('button', { name: 'Wyloguj się' }).click()

  await expect.element(screen.getByLabelText('Twój e-mail')).toBeVisible()
})

test('a missing or wrong email is explained next to the field', async () => {
  const api = startFakeApi(loggedOut)
  const screen = await openApp()

  await screen.getByRole('button', { name: 'Wyślij kod' }).click()

  const field = screen.getByLabelText('Twój e-mail')
  await expect.element(field).toHaveAccessibleDescription(/Wpisz swój e-mail/)
  await expect.element(field).toHaveFocus()
  expect(api.sentTo).toEqual([])
})

test.for([
  [429, /Za dużo prób/],
  [503, /Nie udało się wysłać/],
] as const)('a login email refused with %i is explained', async ([status, message]) => {
  const api = startFakeApi(loggedOut)
  api.failures['/api/login'] = status
  const screen = await openApp()

  await screen.getByLabelText('Twój e-mail').fill('krysia@example.com')
  await screen.getByRole('button', { name: 'Wyślij kod' }).click()

  await expect.element(screen.getByRole('alert').getByText(message)).toBeVisible()
})

test('a mistyped code can be corrected', async () => {
  startFakeApi(loggedOut)
  const screen = await openApp()
  await screen.getByLabelText('Twój e-mail').fill('krysia@example.com')
  await screen.getByRole('button', { name: 'Wyślij kod' }).click()
  const field = screen.getByLabelText('Kod z e-maila')

  await field.fill('12345')
  await screen.getByRole('button', { name: 'Zaloguj się' }).click()
  await expect.element(field).toHaveAccessibleDescription(/6 cyfr/)

  await field.fill('999999')
  await screen.getByRole('button', { name: 'Zaloguj się' }).click()
  await expect.element(field).toHaveAccessibleDescription(/To nie ten kod/)

  await field.fill('123456')
  await screen.getByRole('button', { name: 'Zaloguj się' }).click()
  await expect.element(screen.getByRole('heading', { name: 'Zanim zaczniesz' })).toBeVisible()
})

test('a code that no longer works can be replaced with a new one', async () => {
  const api = startFakeApi(loggedOut)
  const screen = await openApp()
  await screen.getByLabelText('Twój e-mail').fill('krysia@example.com')
  await screen.getByRole('button', { name: 'Wyślij kod' }).click()
  api.failures['/api/login/code'] = 410
  await screen.getByLabelText('Kod z e-maila').fill('123456')
  await screen.getByRole('button', { name: 'Zaloguj się' }).click()
  await expect.element(screen.getByText(/Ten kod już nie działa/)).toBeVisible()

  api.failures = {}
  await screen.getByRole('button', { name: 'Wyślij nowy kod' }).click()
  await expect.element(screen.getByText(/Wysłaliśmy nowy kod/)).toBeVisible()
  expect(api.sentTo).toHaveLength(2)
  await screen.getByLabelText('Kod z e-maila').fill('123456')
  await screen.getByRole('button', { name: 'Zaloguj się' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Zanim zaczniesz' })).toBeVisible()
})

test('the code can still be entered after the phone closed the app in the meantime', async () => {
  startFakeApi(loggedOut)
  const first = await openApp()
  await first.getByLabelText('Twój e-mail').fill('krysia@example.com')
  await first.getByRole('button', { name: 'Wyślij kod' }).click()
  await expect.element(first.getByLabelText('Kod z e-maila')).toBeVisible()
  await first.unmount()

  const second = await openApp()
  await second.getByLabelText('Kod z e-maila').fill('123456')
  await second.getByRole('button', { name: 'Zaloguj się' }).click()

  await expect.element(second.getByRole('heading', { name: 'Zanim zaczniesz' })).toBeVisible()
})

test('a mistyped email can be changed', async () => {
  startFakeApi(loggedOut)
  const screen = await openApp()
  await screen.getByLabelText('Twój e-mail').fill('krysia@exmaple.com')
  await screen.getByRole('button', { name: 'Wyślij kod' }).click()

  await screen.getByRole('button', { name: 'Zmień e-mail' }).click()

  await expect.element(screen.getByLabelText('Twój e-mail')).toHaveValue('krysia@exmaple.com')
})

test('going back to the same email leads to the code already sent', async () => {
  const api = startFakeApi(loggedOut)
  const screen = await openApp()
  await screen.getByLabelText('Twój e-mail').fill('krysia@example.com')
  await screen.getByRole('button', { name: 'Wyślij kod' }).click()
  await screen.getByRole('button', { name: 'Zmień e-mail' }).click()

  await screen.getByRole('button', { name: 'Wyślij kod' }).click()

  await expect.element(screen.getByLabelText('Kod z e-maila')).toBeVisible()
  expect(api.sentTo).toHaveLength(1)
})

test('an old link does not bother somebody who is already logged in', async () => {
  startFakeApi(ready)
  const screen = await openApp('/login/link#used-token')

  await screen.getByRole('button', { name: 'Zaloguj się' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Nowakowie' })).toBeVisible()
})

test('trying again after a lost answer asks for the same family', async () => {
  const api = startFakeApi(familyNeeded)
  api.failures['/api/families'] = 500
  const screen = await openApp()
  await screen.getByLabelText('Nazwa rodziny').fill('Nowakowie')
  await screen.getByLabelText('Twoje imię').fill('Krysia')
  await screen.getByRole('button', { name: 'Załóż rodzinę' }).click()
  await expect.element(screen.getByRole('alert')).toBeVisible()

  api.failures = {}
  await screen.getByRole('button', { name: 'Załóż rodzinę' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Nowakowie' })).toBeVisible()
  expect(api.familyIds).toHaveLength(2)
  expect(api.familyIds[0]).toMatch(/^[0-9a-f-]{36}$/)
  expect(api.familyIds[1]).toBe(api.familyIds[0])
})

test('the link logs in only after a tap, so that mail scanners do not use it up', async () => {
  startFakeApi(loggedOut)
  const screen = await openApp('/login/link#good-token')
  await expect.element(screen.getByRole('button', { name: 'Zaloguj się' })).toBeVisible()

  await screen.getByRole('button', { name: 'Zaloguj się' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Zanim zaczniesz' })).toBeVisible()
  expect(location.pathname + location.hash).toBe('/')
})

test('a used link explains itself and leads to a new one', async () => {
  startFakeApi(loggedOut)
  const screen = await openApp('/login/link#used-token')

  await screen.getByRole('button', { name: 'Zaloguj się' }).click()
  await expect.element(screen.getByText(/Ten link już nie działa/)).toBeVisible()
  await screen.getByRole('button', { name: 'Zaloguj się od nowa' }).click()

  await expect.element(screen.getByLabelText('Twój e-mail')).toBeVisible()
})

test('each missing confirmation is pointed out', async () => {
  startFakeApi(consentNeeded)
  const screen = await openApp()
  const age = screen.getByRole('checkbox', { name: /co najmniej 16 lat/ })
  const health = screen.getByRole('checkbox', { name: /o zdrowiu/ })
  await expect.element(age).not.toBeChecked()
  await expect.element(health).not.toBeChecked()

  await age.click()
  await screen.getByRole('button', { name: 'Dalej' }).click()

  await expect.element(health).toHaveAccessibleDescription(/Zaznacz zgodę/)
  await expect.element(age).not.toHaveAccessibleDescription(/Zaznacz/)
})

test('missing names are pointed out when creating a family', async () => {
  startFakeApi(familyNeeded)
  const screen = await openApp()

  await screen.getByRole('button', { name: 'Załóż rodzinę' }).click()

  await expect.element(screen.getByLabelText('Nazwa rodziny')).toHaveAccessibleDescription(/Wpisz nazwę/)
  await expect.element(screen.getByLabelText('Twoje imię')).toHaveAccessibleDescription(/Wpisz swoje imię/)
  await expect.element(screen.getByLabelText('Nazwa rodziny')).toHaveFocus()
})

test('a session that ended meanwhile leads back to the login screen', async () => {
  const api = startFakeApi(familyNeeded)
  const screen = await openApp()
  await screen.getByLabelText('Nazwa rodziny').fill('Nowakowie')
  await screen.getByLabelText('Twoje imię').fill('Krysia')

  api.me = loggedOut
  api.failures['/api/families'] = 401
  await screen.getByRole('button', { name: 'Załóż rodzinę' }).click()

  await expect.element(screen.getByLabelText('Twój e-mail')).toBeVisible()
})

test('without a connection the app says so and can try again', async () => {
  const api = startFakeApi(ready)
  api.failures['/api/me'] = 500
  const screen = await openApp()
  await expect.element(screen.getByText(/Nie udało się połączyć/)).toBeVisible()

  api.failures = {}
  await screen.getByRole('button', { name: 'Spróbuj ponownie' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Nowakowie' })).toBeVisible()
})
