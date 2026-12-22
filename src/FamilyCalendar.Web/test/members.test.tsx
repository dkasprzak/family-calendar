import { expect, test } from 'vitest'
import { userEvent } from 'vitest/browser'
import { anEvent, familyOf, ready, startFakeApi } from './fakeApi'
import { dayPlan as plan, dotColors, openApp, type Screen } from './openApp'

const members = (screen: Screen) => screen.getByRole('list', { name: 'Członkowie rodziny' }).getByRole('listitem')
const newName = (screen: Screen) => screen.getByLabelText('Imię nowej osoby')
const add = (screen: Screen) => screen.getByRole('button', { name: 'Dodaj osobę' })

/** Opens the menu beside a person and picks one of its actions. */
async function choose(screen: Screen, name: string, action: string) {
  await screen.getByRole('button', { name: `Więcej: ${name}` }).click()
  await screen.getByRole('menuitem', { name: action }).click()
}

async function openMembers() {
  const screen = await openApp()
  await screen.getByRole('button', { name: 'Ustawienia' }).click()
  await screen.getByRole('button', { name: 'Zmień członków rodziny' }).click()
  await expect.element(screen.getByRole('heading', { name: 'Członkowie rodziny' })).toBeVisible()
  return screen
}

test('an owner adds somebody with just a name, and an event can concern them', async () => {
  const api = startFakeApi(ready)
  const screen = await openMembers()
  await newName(screen).fill(' Zosia ')
  await add(screen).click()

  await expect.element(members(screen)).toHaveLength(2)
  await expect.element(members(screen).nth(1).getByText('Zosia', { exact: true })).toBeVisible()
  expect(dotColors(members(screen).nth(1))).toEqual(['rgb(0, 121, 140)'])
  // Ready for the next person.
  await expect.element(newName(screen)).toHaveValue('')
  await newName(screen).fill('Antek')
  await add(screen).click()
  await expect.element(members(screen)).toHaveLength(3)
  expect(api.memberRequests.map(({ name }) => name)).toEqual(['Zosia', 'Antek'])
  expect(api.memberRequests[0]!.id).not.toBe(api.memberRequests[1]!.id)

  // Back to the settings, then back to the Calendar.
  await screen.getByRole('button', { name: 'Wróć' }).click()
  await expect.element(screen.getByRole('heading', { name: 'Ustawienia' })).toBeVisible()
  await screen.getByRole('button', { name: 'Wróć' }).click()
  await screen.getByRole('button', { name: 'Dodaj' }).click()
  await expect.element(screen.getByRole('button', { name: 'Zosia' })).toBeVisible()
})

test('a changed name shows everywhere, also in events', async () => {
  const family = familyOf('Krysia', 'Zosia')
  const api = startFakeApi(family)
  api.events = [anEvent({ title: 'Basen', date: '2026-12-18', concerns: family.families[0].members.slice(1) })]
  const screen = await openApp()
  await expect.element(plan(screen).getByText('Cały dzień, Zosia')).toBeVisible()
  await screen.getByRole('button', { name: 'Ustawienia' }).click()
  await screen.getByRole('button', { name: 'Zmień członków rodziny' }).click()

  await choose(screen, 'Zosia', 'Zmień imię')
  const name = screen.getByLabelText('Imię', { exact: true })
  await expect.element(name).toHaveFocus()
  await expect.element(name).toHaveValue('Zosia')
  await name.fill('Zofia')
  await screen.getByRole('button', { name: 'Zapisz' }).click()

  await expect.element(members(screen).nth(1).getByText('Zofia', { exact: true })).toBeVisible()
  await expect.element(name).not.toBeInTheDocument()
  await expect.element(screen.getByRole('button', { name: 'Więcej: Zofia' })).toHaveFocus()
  await screen.getByRole('button', { name: 'Wróć' }).click()
  await screen.getByRole('button', { name: 'Wróć' }).click()
  await expect.element(plan(screen).getByText('Cały dzień, Zofia')).toBeVisible()
})

test('changing a name can be given up', async () => {
  startFakeApi(familyOf('Krysia', 'Zosia'))
  const screen = await openMembers()
  await choose(screen, 'Zosia', 'Zmień imię')
  await screen.getByLabelText('Imię', { exact: true }).fill('Ola')
  await screen.getByRole('button', { name: 'Anuluj' }).click()

  await expect.element(members(screen).nth(1).getByText('Zosia', { exact: true })).toBeVisible()
})

test('a missing name is pointed out', async () => {
  const api = startFakeApi(ready)
  const screen = await openMembers()
  await add(screen).click()

  await expect.element(newName(screen)).toHaveAccessibleDescription('Wpisz imię.')
  await expect.element(newName(screen)).toHaveFocus()
  expect(api.memberRequests).toEqual([])
})

test('a name survives a failed save, and trying again asks for the same person', async () => {
  const api = startFakeApi(ready)
  api.failures['/api/families/f1/members'] = 500
  const screen = await openMembers()
  await newName(screen).fill('Zosia')
  await add(screen).click()
  await expect.element(screen.getByText(/Coś poszło nie tak/)).toBeVisible()

  api.failures = {}
  await add(screen).click()

  await expect.element(members(screen)).toHaveLength(2)
  expect(api.memberRequests).toHaveLength(2)
  expect(api.memberRequests[1]).toEqual(api.memberRequests[0])
})

test('a person saved without an answer appears, and the next one does not replace them', async () => {
  const api = startFakeApi(ready)
  api.losesMemberAnswers = true
  const screen = await openMembers()
  await newName(screen).fill('Zosia')
  await add(screen).click()

  await expect.element(members(screen).getByText('Zosia', { exact: true })).toBeVisible()
  await expect.element(newName(screen)).toHaveValue('')
  await expect.element(screen.getByText(/Coś poszło nie tak/)).not.toBeInTheDocument()

  api.losesMemberAnswers = false
  await newName(screen).fill('Antek')
  await add(screen).click()
  await expect.element(members(screen)).toHaveLength(3)
  await expect.element(members(screen).getByText('Zosia', { exact: true })).toBeVisible()
})

test('a saved person is shown even when the family cannot be loaded again', async () => {
  const api = startFakeApi(ready)
  const screen = await openMembers()
  api.failures['/api/me'] = 500
  await newName(screen).fill('Zosia')
  await add(screen).click()

  await expect.element(members(screen)).toHaveLength(2)
})

test('only an owner is offered to manage members', async () => {
  const family = familyOf('Krysia', 'Zosia').families[0]
  startFakeApi({ ...ready, families: [{ ...family, member: { ...family.member, role: 'member' } }] })
  const screen = await openApp()

  await screen.getByRole('button', { name: 'Ustawienia' }).click()

  await expect.element(screen.getByRole('button', { name: 'Wyloguj się' })).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'Zmień członków rodziny' })).not.toBeInTheDocument()
})

test('an owner invites somebody without an account and sends them the link', async () => {
  const api = startFakeApi(familyOf('Krysia', 'Zosia'))
  api.inviteStatuses = [{ memberId: 'm2', activeUntil: null }]
  const screen = await openMembers()
  await expect.element(members(screen).nth(1).getByText('Nie korzysta jeszcze z aplikacji.')).toBeVisible()
  // Krysia has an Account already: nothing to invite her to, and no line about it.
  await screen.getByRole('button', { name: 'Więcej: Krysia' }).click()
  await expect.element(screen.getByRole('menuitem')).toHaveTextContent('Zmień imię')
  await screen.getByRole('button', { name: 'Więcej: Krysia' }).click()
  await expect.element(screen.getByRole('menu')).not.toBeInTheDocument()

  await choose(screen, 'Zosia', 'Zaproś')

  const link = screen.getByLabelText('Link dla: Zosia')
  await expect.element(link).toHaveValue(`${location.origin}/invite#invite-1`)
  await expect.element(link).toHaveFocus()
  await expect.element(screen.getByText(/Działa 7 dni i tylko raz/)).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'Kopiuj link' })).toBeVisible()
  await screen.getByRole('button', { name: 'Gotowe' }).click()

  await expect.element(link).not.toBeInTheDocument()
  await expect.element(members(screen).nth(1).getByText('Zaproszenie ważne do 25 grudnia.')).toBeVisible()
  expect(api.madeInvites).toEqual([['m2', 'invite-1']])
})

test('an owner replaces a link with a new one, or revokes it', async () => {
  const api = startFakeApi(familyOf('Krysia', 'Zosia'))
  api.inviteStatuses = [{ memberId: 'm2', activeUntil: '2026-12-20T09:00:00Z' }]
  const screen = await openMembers()
  await expect.element(screen.getByText('Zaproszenie ważne do 20 grudnia.')).toBeVisible()

  await choose(screen, 'Zosia', 'Nowy link')
  await expect.element(screen.getByLabelText('Link dla: Zosia')).toHaveValue(`${location.origin}/invite#invite-1`)
  await screen.getByRole('button', { name: 'Gotowe' }).click()
  await choose(screen, 'Zosia', 'Unieważnij zaproszenie')

  await expect.element(screen.getByText('Nie korzysta jeszcze z aplikacji.')).toBeVisible()
  await screen.getByRole('button', { name: 'Więcej: Zosia' }).click()
  await expect.element(screen.getByRole('menuitem', { name: 'Zaproś' })).toBeVisible()
})

test('a link that could not be made is explained, and trying again works', async () => {
  const api = startFakeApi(familyOf('Krysia', 'Zosia'))
  api.inviteStatuses = [{ memberId: 'm2', activeUntil: null }]
  api.failures['POST /api/families/f1/members/:id/invites'] = 500
  const screen = await openMembers()

  await choose(screen, 'Zosia', 'Zaproś')
  await expect.element(members(screen).nth(1).getByText(/Coś poszło nie tak/)).toBeVisible()
  api.failures = {}
  await choose(screen, 'Zosia', 'Zaproś')

  await expect.element(screen.getByLabelText('Link dla: Zosia')).toHaveValue(`${location.origin}/invite#invite-2`)
})

test('without knowing who can be invited the members screen says so', async () => {
  const api = startFakeApi(familyOf('Krysia', 'Zosia'))
  api.failures['GET /api/families/f1/invites'] = 500
  const screen = await openMembers()
  await expect.element(screen.getByText(/Nie udało się wczytać zaproszeń/)).toBeVisible()

  api.failures = {}
  api.inviteStatuses = [{ memberId: 'm2', activeUntil: null }]
  await screen.getByRole('button', { name: 'Spróbuj ponownie' }).click()

  await expect.element(screen.getByText('Nie korzysta jeszcze z aplikacji.')).toBeVisible()
})

test('a menu closes with Escape or a tap elsewhere, and the focus goes back to its button', async () => {
  startFakeApi(familyOf('Krysia', 'Zosia'))
  const screen = await openMembers()
  const more = screen.getByRole('button', { name: 'Więcej: Zosia' })

  await more.click()
  await expect.element(more).toHaveAttribute('aria-expanded', 'true')
  await expect.element(screen.getByRole('menuitem', { name: 'Zmień imię' })).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  await expect.element(screen.getByRole('menu')).not.toBeInTheDocument()
  await expect.element(more).toHaveFocus()

  await more.click()
  await screen.getByRole('heading', { name: 'Członkowie rodziny' }).click()
  await expect.element(screen.getByRole('menu')).not.toBeInTheDocument()
})
