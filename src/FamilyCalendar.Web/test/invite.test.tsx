import { expect, test } from 'vitest'
import type { InviteView } from '../src/api'
import { loggedOut, ready, startFakeApi } from './fakeApi'
import { openApp, type Screen } from './openApp'

const forZosia: InviteView = { state: 'valid', familyName: 'Kowalscy', memberName: 'Zosia', invitedBy: 'Krysia' }

async function logIn(screen: Screen) {
  await screen.getByLabelText('Twój e-mail').fill('zosia@example.com')
  await screen.getByRole('button', { name: 'Wyślij kod' }).click()
  await screen.getByLabelText('Kod z e-maila').fill('123456')
  await screen.getByRole('button', { name: 'Zaloguj się' }).click()
  await screen.getByRole('checkbox', { name: /co najmniej 16 lat/ }).click()
  await screen.getByRole('checkbox', { name: /o zdrowiu/ }).click()
  await screen.getByRole('button', { name: 'Dalej' }).click()
}

test('a new person taps the link, logs in and sees the family calendar as the member they are', async () => {
  const api = startFakeApi(loggedOut)
  api.invites['for-zosia'] = forZosia
  const screen = await openApp('/invite#for-zosia')

  await expect.element(screen.getByRole('heading', { name: 'Zaproszenie do rodziny Kowalscy' })).toBeVisible()
  await expect.element(screen.getByText(/Krysia zaprasza Cię/)).toBeVisible()
  await expect.element(screen.getByText(/jako Zosia/)).toBeVisible()
  await screen.getByRole('button', { name: 'Dołącz' }).click()
  await logIn(screen)

  await expect.element(screen.getByRole('heading', { name: 'Kowalscy' })).toBeVisible()
  expect(api.acceptedInvites).toEqual(['for-zosia'])
  expect(location.pathname + location.hash).toBe('/')
})

test('somebody already logged in joins with one tap', async () => {
  const api = startFakeApi(ready)
  api.invites['for-zosia'] = forZosia
  const screen = await openApp('/invite#for-zosia')

  await screen.getByRole('button', { name: 'Dołącz' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Nowakowie, Kowalscy' })).toBeVisible()
  expect(api.acceptedInvites).toEqual(['for-zosia'])
})

test('somebody already in the family is told so, and the invite stays for whom it was meant', async () => {
  const api = startFakeApi(ready)
  api.invites['for-zosia'] = { ...forZosia, familyName: 'Nowakowie' }
  const screen = await openApp('/invite#for-zosia')

  await screen.getByRole('button', { name: 'Dołącz' }).click()

  await expect.element(screen.getByRole('heading', { name: 'Już jesteś w tej rodzinie' })).toBeVisible()
  await expect.element(screen.getByText(/dla osoby Zosia nadal działa/)).toBeVisible()
  expect(api.invites['for-zosia']!.state).toBe('valid')
  await screen.getByRole('button', { name: 'Przejdź do kalendarza' }).click()
  await expect.element(screen.getByRole('heading', { name: 'Nowakowie' })).toBeVisible()
})

test.for([
  ['expired', 'To zaproszenie wygasło', /7 dni/],
  ['used', 'To zaproszenie zostało już użyte', /tylko raz/],
  ['revoked', 'To zaproszenie zostało unieważnione', /nowe/],
] as const)('a link that is %s says what happened and who can send a new one', async ([state, title, why]) => {
  const api = startFakeApi(loggedOut)
  api.invites['old'] = { ...forZosia, state }
  const screen = await openApp('/invite#old')

  await expect.element(screen.getByRole('heading', { name: title })).toBeVisible()
  await expect.element(screen.getByText(why)).toBeVisible()
  await expect.element(screen.getByText(/może Ci wysłać Krysia/)).toBeVisible()
  await screen.getByRole('button', { name: 'Przejdź do aplikacji' }).click()

  await expect.element(screen.getByLabelText('Twój e-mail')).toBeVisible()
  expect(location.pathname).toBe('/')
})

test('a link that stopped working while the person logged in says so after logging in', async () => {
  const api = startFakeApi(loggedOut)
  api.invites['for-zosia'] = forZosia
  const screen = await openApp('/invite#for-zosia')
  await screen.getByRole('button', { name: 'Dołącz' }).click()
  api.invites['for-zosia'] = { ...forZosia, state: 'revoked' }

  await logIn(screen)

  await expect.element(screen.getByRole('heading', { name: 'To zaproszenie zostało unieważnione' })).toBeVisible()
  await screen.getByRole('button', { name: 'Dalej' }).click()
  await expect.element(screen.getByRole('heading', { name: 'Załóż rodzinę' })).toBeVisible()
})

test('a damaged link says so', async () => {
  startFakeApi(loggedOut)
  const screen = await openApp('/invite#half-of-a-tok')

  await expect.element(screen.getByRole('heading', { name: 'Ten link nie działa' })).toBeVisible()
  await expect.element(screen.getByText(/Poproś osobę, która go wysłała/)).toBeVisible()
})

test('logging out forgets an invite not yet accepted, so that the next person on the phone does not join with it', async () => {
  const api = startFakeApi(loggedOut)
  api.invites['for-zosia'] = forZosia
  const screen = await openApp('/invite#for-zosia')
  await screen.getByRole('button', { name: 'Dołącz' }).click()
  await screen.getByLabelText('Twój e-mail').fill('zosia@example.com')
  await screen.getByRole('button', { name: 'Wyślij kod' }).click()
  await screen.getByLabelText('Kod z e-maila').fill('123456')
  await screen.getByRole('button', { name: 'Zaloguj się' }).click()
  await screen.getByRole('button', { name: 'Wyloguj się' }).click()

  await logIn(screen)

  await expect.element(screen.getByRole('heading', { name: 'Załóż rodzinę' })).toBeVisible()
  expect(api.acceptedInvites).toEqual([])
})
