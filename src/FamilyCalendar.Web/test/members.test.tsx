import { expect, test } from 'vitest'
import { anEvent, familyOf, ready, startFakeApi } from './fakeApi'
import { dayPlan as plan, dotColors, openApp, type Screen } from './openApp'

const members = (screen: Screen) => screen.getByRole('list', { name: 'Członkowie rodziny' }).getByRole('listitem')
const newName = (screen: Screen) => screen.getByLabelText('Imię nowej osoby')
const add = (screen: Screen) => screen.getByRole('button', { name: 'Dodaj osobę' })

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

  const change = screen.getByRole('button', { name: 'Zmień imię: Zosia' })
  await change.click()
  const name = screen.getByLabelText('Imię', { exact: true })
  await expect.element(name).toHaveFocus()
  await expect.element(name).toHaveValue('Zosia')
  await name.fill('Zofia')
  await screen.getByRole('button', { name: 'Zapisz' }).click()

  await expect.element(members(screen).nth(1).getByText('Zofia', { exact: true })).toBeVisible()
  await expect.element(name).not.toBeInTheDocument()
  await expect.element(screen.getByRole('button', { name: 'Zmień imię: Zofia' })).toHaveFocus()
  await screen.getByRole('button', { name: 'Wróć' }).click()
  await screen.getByRole('button', { name: 'Wróć' }).click()
  await expect.element(plan(screen).getByText('Cały dzień, Zofia')).toBeVisible()
})

test('changing a name can be given up', async () => {
  startFakeApi(familyOf('Krysia', 'Zosia'))
  const screen = await openMembers()
  await screen.getByRole('button', { name: 'Zmień imię: Zosia' }).click()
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
