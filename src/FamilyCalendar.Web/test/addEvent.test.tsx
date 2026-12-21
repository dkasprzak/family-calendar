import { expect, test } from 'vitest'
import { userEvent } from 'vitest/browser'
import { anEvent, familyOf, ready, startFakeApi } from './fakeApi'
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

  await screen.getByLabelText('Nazwa').fill('Okulista')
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
      endDate: null,
      startTime: null,
      endTime: null,
      place: null,
      note: null,
      concerns: [],
    },
  ])
})

test('hours, place and note can be added', async () => {
  startFakeApi(ready)
  const screen = await openForm()
  await screen.getByLabelText('Nazwa').fill('Okulista')
  await expect.element(screen.getByLabelText('Godzina')).toHaveAccessibleDescription('Cały dzień')
  await expect.element(screen.getByLabelText('Godzina do')).not.toBeInTheDocument()
  await screen.getByLabelText('Godzina').fill('08:15')
  await screen.getByLabelText('Godzina do').fill('09:00')
  await screen.getByRole('button', { name: 'Dodaj miejsce lub notatkę' }).click()
  await screen.getByLabelText('Miejsce').fill('ul. Lipowa 3')
  await expect.element(screen.getByLabelText('Notatka')).toHaveAccessibleDescription(/nie wpisuj.*diagnoz/i)
  await screen.getByLabelText('Notatka').fill('Wziąć okulary.')
  await save(screen).click()

  await expect.element(plan(screen).getByText('8:15–9:00, cała rodzina')).toBeVisible()
  await expect.element(plan(screen).getByText('ul. Lipowa 3')).toBeVisible()
  await expect.element(plan(screen).getByText('Wziąć okulary.')).toBeVisible()
})

test('an event can concern one person, several or the whole family', async () => {
  const api = startFakeApi(familyOf('Krysia', 'Zosia', 'Antek'))
  const screen = await openForm()
  const who = screen.getByRole('group', { name: 'Kogo dotyczy?' })
  const chip = (name: string) => who.getByRole('button', { name })
  const chosen = who.getByRole('button', { pressed: true })
  await expect.element(chosen).toHaveTextContent('Cała rodzina')

  await chip('Antek').click()
  await expect.element(chosen).toHaveTextContent('Antek')
  await chip('Antek').click()
  await expect.element(chosen).toHaveTextContent('Cała rodzina')
  await chip('Antek').click()
  await chip('Cała rodzina').click()
  await expect.element(chosen).toHaveTextContent('Cała rodzina')

  await chip('Antek').click()
  await chip('Zosia').click()
  await expect.element(chosen).toHaveLength(2)
  await screen.getByLabelText('Nazwa').fill('Basen')
  // What is shown right after saving must not depend on loading the calendar again.
  api.failures['GET /api/events'] = 500
  await save(screen).click()

  await expect.element(plan(screen).getByText('Cały dzień, Zosia, Antek')).toBeVisible()
  expect(api.eventRequests[0]!.concerns).toEqual(['m2', 'm3'])
})

test('a missing title is pointed out', async () => {
  const api = startFakeApi(ready)
  const screen = await openForm()
  await save(screen).click()

  const title = screen.getByLabelText('Nazwa')
  await expect.element(title).toHaveAccessibleDescription('Wpisz nazwę, żeby zapisać wydarzenie.')
  await expect.element(title).toHaveFocus()
  await expect.element(title).toBeInViewport()

  await title.fill('O')
  await expect.element(title).not.toHaveAccessibleDescription()
  expect(api.eventRequests).toEqual([])
})

test('an end before the start and a half-typed hour are pointed out', async () => {
  const api = startFakeApi(ready)
  const screen = await openForm()
  await screen.getByLabelText('Nazwa').fill('Okulista')
  const start = screen.getByLabelText(/^Godzina( od)?$/)
  await start.click()
  await userEvent.keyboard('10')
  await save(screen).click()
  await expect.element(start).toHaveAccessibleDescription(/Wpisz godzinę i minuty/)

  await start.fill('10:00')
  await screen.getByLabelText('Godzina do').fill('09:00')
  await save(screen).click()
  await expect.element(screen.getByLabelText('Godzina do')).toHaveAccessibleDescription(/później/)
  expect(api.eventRequests).toEqual([])

  await screen.getByRole('button', { name: 'Zmień na cały dzień' }).click()
  await save(screen).click()
  await expect.element(plan(screen).getByText('Cały dzień, cała rodzina')).toBeVisible()
})

test('a Multi-day Event is one event, of whole days, shown with its last day', async () => {
  const api = startFakeApi(ready)
  const screen = await openForm()
  await screen.getByLabelText('Nazwa').fill('Wyjazd')
  await screen.getByRole('button', { name: /^niedziela, 27 grudnia/ }).click()
  const end = screen.getByLabelText('Do kiedy')
  await expect.element(end).toHaveAccessibleDescription('Ten sam dzień')
  await expect.element(end).toHaveAttribute('min', '2026-12-27')
  await screen.getByLabelText('Godzina').fill('10:00')

  await end.fill('2027-01-02')
  await expect.element(screen.getByText('27 grudnia – 2 stycznia 2027', { exact: true })).toBeVisible()
  // A Multi-day Event takes whole days.
  await expect.element(screen.getByLabelText(/^Godzina/)).not.toBeInTheDocument()
  await save(screen).click()

  await expect.element(plan(screen).getByRole('heading', { name: /^Niedziela, 27 grudnia/ })).toBeVisible()
  await expect.element(plan(screen).getByText('27 grudnia – 2 stycznia 2027, cała rodzina')).toBeVisible()
  expect(api.eventRequests[0]).toMatchObject({ date: '2026-12-27', endDate: '2027-01-02', startTime: null, endTime: null })
})

test('a saved Multi-day Event is in every month it lasts in, even when the calendar cannot be refreshed', async () => {
  const api = startFakeApi(ready)
  const screen = await openForm()
  await screen.getByLabelText('Nazwa').fill('Ferie')
  // Months already seen, of which the app keeps what it knows.
  for (const month of ['styczeń', 'luty']) {
    await screen.getByRole('button', { name: `Następny miesiąc: ${month}` }).click()
    await expect.element(screen.getByRole('button', { name: /^\S+, 1 \S+: nic nie zapisano$/ })).toBeVisible()
  }
  await screen.getByRole('button', { name: /^Poprzedni miesiąc/ }).click()
  await screen.getByRole('button', { name: /^Poprzedni miesiąc/ }).click()
  await screen.getByRole('button', { name: /^środa, 30 grudnia/ }).click()
  await screen.getByLabelText('Do kiedy').fill('2027-02-01')
  api.failures['GET /api/events'] = 500
  await save(screen).click()
  await expect.element(plan(screen).getByText('Ferie')).toBeVisible()

  for (const month of ['styczeń', 'luty']) {
    await screen.getByRole('button', { name: `Następny miesiąc: ${month}` }).click()
    await expect.element(screen.getByRole('button', { name: /^\S+, 1 \S+: Ferie/ })).toBeVisible()
  }
})

test('the last day can be taken back, and cannot come before the first', async () => {
  const api = startFakeApi(ready)
  const screen = await openForm()
  await screen.getByLabelText('Nazwa').fill('Wyjazd')
  await screen.getByRole('button', { name: /^wtorek, 22 grudnia/ }).click()
  const end = screen.getByLabelText('Do kiedy')
  await end.fill('2026-12-24')
  await screen.getByRole('button', { name: 'Zmień na jeden dzień' }).click()
  await expect.element(end).toHaveValue('')
  await expect.element(screen.getByLabelText('Godzina')).toBeVisible()

  // The picker offers no earlier day, but a first day moved past the last one makes it so.
  await end.fill('2026-12-24')
  await screen.getByRole('button', { name: /^sobota, 26 grudnia/ }).click()
  await expect.element(end).toHaveAccessibleDescription('Wybierz dzień nie wcześniejszy niż początek.')
  await screen.getByRole('button', { name: /^wtorek, 22 grudnia/ }).click()
  await end.fill('2026-12-20')
  await save(screen).click()
  await expect.element(end).toHaveAccessibleDescription('Wybierz dzień nie wcześniejszy niż początek.')
  await expect.element(end).toHaveFocus()
  expect(api.eventRequests).toEqual([])

  await end.fill('2026-12-22')
  await expect.element(end).not.toHaveAccessibleDescription('Wybierz dzień nie wcześniejszy niż początek.')
  await save(screen).click()
  await expect.element(plan(screen).getByText('Cały dzień, cała rodzina')).toBeVisible()
  expect(api.eventRequests[0]).toMatchObject({ date: '2026-12-22', endDate: null })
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
  await screen.getByLabelText('Nazwa').fill('Okulista')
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
  await screen.getByLabelText('Nazwa').fill('Okulista')
  await screen.getByRole('button', { name: /^wtorek, 22 grudnia/ }).click()
  let release = () => {}
  api.eventsHeldBy = new Promise((resolve) => (release = resolve))
  await save(screen).click()
  await screen.getByRole('button', { name: 'Anuluj' }).click()
  await screen.getByRole('button', { name: 'Dodaj' }).click()
  await screen.getByLabelText('Nazwa').fill('Basen')

  release()

  // The grid in the second form learns about the event that did get saved.
  await expect.element(screen.getByRole('button', { name: 'wtorek, 22 grudnia: Okulista' })).toBeVisible()
  await expect.element(screen.getByLabelText('Nazwa')).toHaveValue('Basen')
})

test('a saved event is shown even when the calendar cannot be refreshed', async () => {
  const api = startFakeApi(ready)
  const screen = await openForm()
  await screen.getByLabelText('Nazwa').fill('Okulista')
  await expect.element(screen.getByRole('button', { name: /^wtorek, 22 grudnia: nic/ })).toBeVisible()
  api.failures['GET /api/events'] = 500
  await save(screen).click()

  await expect.element(plan(screen).getByText('Okulista')).toBeVisible()
  await expect.element(screen.getByText(/pierwsze wydarzenie/)).not.toBeInTheDocument()
})

test('the hour can be taken back with the button and with "Reset" in the iPhone picker', async () => {
  startFakeApi(ready)
  const screen = await openForm()
  const start = screen.getByLabelText(/^Godzina( od)?$/)
  const end = screen.getByLabelText('Godzina do')

  await start.fill('10:00')
  await end.fill('11:00')
  await screen.getByRole('button', { name: 'Zmień na cały dzień' }).click()
  await expect.element(start).toHaveValue('')
  await expect.element(end).not.toBeInTheDocument()
  // On the iPhone, focusing the field would open the picker, which fills in the current hour.
  await expect.element(start).not.toHaveFocus()

  await start.fill('10:00')
  await expect.element(end).toHaveValue('')
  await end.fill('11:00')
  resetLikeIPhone(end.element() as HTMLInputElement)
  await expect.element(end).toHaveValue('')
  resetLikeIPhone(start.element() as HTMLInputElement)
  await expect.element(start).toHaveAccessibleDescription('Cały dzień')
})

/** "Reset" in the iPhone picker brings back the value from the HTML attribute. */
function resetLikeIPhone(input: HTMLInputElement) {
  const { set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!
  set!.call(input, input.defaultValue)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
