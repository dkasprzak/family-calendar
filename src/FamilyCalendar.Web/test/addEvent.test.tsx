import { expect, test } from 'vitest'
import { userEvent } from 'vitest/browser'
import { anEvent, ready, startFakeApi } from './fakeApi'
import { dayPlan as plan, openApp, type Screen } from './openApp'

const save = (screen: Screen) => screen.getByRole('button', { name: 'Zapisz' })

async function openForm() {
  const screen = await openApp()
  await screen.getByRole('button', { name: 'Dodaj' }).click()
  return screen
}

test('a title and a day are enough, and the day of the new event opens', async () => {
  const api = startFakeApi(ready)
  const screen = await openForm()
  await expect.element(screen.getByRole('heading', { name: 'Nowe wydarzenie' })).toBeVisible()

  await screen.getByLabelText('Co się dzieje?').fill('Okulista')
  await screen.getByRole('button', { name: 'Następny miesiąc: styczeń' }).click()
  await screen.getByRole('button', { name: /^wtorek, 12 stycznia/ }).click()
  await expect.element(screen.getByText('Wtorek, 12 stycznia 2027')).toBeVisible()
  await save(screen).click()

  await expect.element(screen.getByRole('heading', { name: 'Styczeń 2027' })).toBeVisible()
  await expect.element(plan(screen).getByRole('heading', { name: /^Wtorek, 12 stycznia/ })).toHaveFocus()
  await expect.element(plan(screen).getByText('Okulista')).toBeInViewport()
  await expect.element(plan(screen).getByText('Cały dzień, cała rodzina')).toBeVisible()
  expect(api.eventRequests).toEqual([
    {
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      familyId: 'f1',
      title: 'Okulista',
      date: '2027-01-12',
      startTime: null,
      endTime: null,
      place: null,
      note: null,
    },
  ])
})

test('hours, place and note can be added', async () => {
  startFakeApi(ready)
  const screen = await openForm()
  await screen.getByLabelText('Co się dzieje?').fill('Okulista')
  await expect.element(screen.getByLabelText(/^Do której/)).not.toBeInTheDocument()
  await screen.getByLabelText('O której?').fill('08:15')
  await screen.getByLabelText(/^Do której/).fill('09:00')
  await screen.getByText('Więcej: miejsce, notatka').click()
  await screen.getByLabelText('Miejsce').fill('ul. Lipowa 3')
  await expect.element(screen.getByLabelText('Notatka')).toHaveAccessibleDescription(/nie wpisuj.*diagnoz/i)
  await screen.getByLabelText('Notatka').fill('Wziąć okulary.')
  await save(screen).click()

  await expect.element(plan(screen).getByText('8:15–9:00, cała rodzina')).toBeVisible()
  await expect.element(plan(screen).getByText('ul. Lipowa 3')).toBeVisible()
  await expect.element(plan(screen).getByText('Wziąć okulary.')).toBeVisible()
})

test('a missing title is pointed out', async () => {
  const api = startFakeApi(ready)
  const screen = await openForm()
  await save(screen).click()

  const title = screen.getByLabelText('Co się dzieje?')
  await expect.element(title).toHaveAccessibleDescription('Wpisz nazwę, żeby zapisać wydarzenie.')
  await expect.element(title).toHaveFocus()
  await expect.element(title).toBeInViewport()
  expect(api.eventRequests).toEqual([])
})

test('an end before the start and a half-typed hour are pointed out', async () => {
  const api = startFakeApi(ready)
  const screen = await openForm()
  await screen.getByLabelText('Co się dzieje?').fill('Okulista')
  const start = screen.getByLabelText('O której?')
  await start.click()
  await userEvent.keyboard('10')
  await save(screen).click()
  await expect.element(start).toHaveAccessibleDescription(/Wpisz godzinę i minuty/)

  await start.fill('10:00')
  await screen.getByLabelText(/^Do której/).fill('09:00')
  await save(screen).click()
  await expect.element(screen.getByLabelText(/^Do której/)).toHaveAccessibleDescription(/później/)
  expect(api.eventRequests).toEqual([])

  await screen.getByRole('button', { name: 'Cały dzień' }).click()
  await save(screen).click()
  await expect.element(plan(screen).getByText('Cały dzień, cała rodzina')).toBeVisible()
})

test('the form shows busy days and does not offer past ones', async () => {
  const api = startFakeApi(ready)
  api.events = [anEvent({ title: 'Basen', date: '2026-12-22', startTime: '17:00:00' })]
  const screen = await openForm()

  await expect.element(screen.getByRole('button', { name: 'wtorek, 22 grudnia: 17:00 Basen' })).toBeEnabled()
  await expect.element(screen.getByRole('button', { name: /^czwartek, 17 grudnia/ })).toBeDisabled()
  await expect.element(screen.getByRole('button', { name: /^piątek, 18 grudnia/ })).toBeEnabled()
  await expect.element(screen.getByRole('button', { name: /^Poprzedni miesiąc/ })).not.toBeInTheDocument()
  await screen.getByRole('button', { name: /^Następny miesiąc/ }).click()
  await expect.element(screen.getByRole('button', { name: /^Poprzedni miesiąc/ })).toBeVisible()
})

test('the form starts with the day being viewed, or with today when that day has passed', async () => {
  startFakeApi(ready)
  const screen = await openApp()
  await screen.getByRole('button', { name: /^wtorek, 22 grudnia/ }).click()
  await screen.getByRole('button', { name: 'Dodaj' }).click()
  await expect.element(screen.getByText('Wtorek, 22 grudnia', { exact: true })).toBeVisible()

  await screen.getByRole('button', { name: 'Anuluj' }).click()
  await expect.element(plan(screen).getByRole('heading', { name: /^Wtorek, 22 grudnia/ })).toBeVisible()
  await screen.getByRole('button', { name: /^środa, 9 grudnia/ }).click()
  await screen.getByRole('button', { name: 'Dodaj' }).click()
  await expect.element(screen.getByText('Piątek, 18 grudnia', { exact: true })).toBeVisible()
})

test('what was typed survives a failed save, and trying again asks for the same event', async () => {
  const api = startFakeApi(ready)
  api.failures['/api/events'] = 500
  const screen = await openForm()
  await screen.getByLabelText('Co się dzieje?').fill('Okulista')
  await save(screen).click()
  await expect.element(screen.getByText(/Coś poszło nie tak/)).toBeInViewport()

  api.failures = {}
  await save(screen).click()

  await expect.element(plan(screen).getByText('Okulista')).toBeVisible()
  expect(api.eventRequests).toHaveLength(2)
  expect(api.eventRequests[1]).toEqual(api.eventRequests[0])
})

test('cancelling while the event is being saved does not bring anybody back later', async () => {
  const api = startFakeApi(ready)
  const screen = await openForm()
  await screen.getByLabelText('Co się dzieje?').fill('Okulista')
  await screen.getByRole('button', { name: /^wtorek, 22 grudnia/ }).click()
  let release = () => {}
  api.eventsHeldBy = new Promise((resolve) => (release = resolve))
  await save(screen).click()
  await screen.getByRole('button', { name: 'Anuluj' }).click()
  await screen.getByRole('button', { name: 'Dodaj' }).click()
  await screen.getByLabelText('Co się dzieje?').fill('Basen')

  release()

  // The grid in the second form learns about the event that did get saved.
  await expect.element(screen.getByRole('button', { name: 'wtorek, 22 grudnia: Okulista' })).toBeVisible()
  await expect.element(screen.getByLabelText('Co się dzieje?')).toHaveValue('Basen')
})

test('a saved event is shown even when the calendar cannot be refreshed', async () => {
  const api = startFakeApi(ready)
  const screen = await openForm()
  await screen.getByLabelText('Co się dzieje?').fill('Okulista')
  await expect.element(screen.getByRole('button', { name: /^wtorek, 22 grudnia: nic/ })).toBeVisible()
  api.failures['GET /api/events'] = 500
  await save(screen).click()

  await expect.element(plan(screen).getByText('Okulista')).toBeVisible()
  await expect.element(screen.getByText(/pierwsze wydarzenie/)).not.toBeInTheDocument()
})
