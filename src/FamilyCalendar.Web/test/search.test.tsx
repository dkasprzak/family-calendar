import { expect, test } from 'vitest'
import { anEvent, familyOf, ready, startFakeApi } from './fakeApi'
import { dayPlan, dotColors, openApp, type Screen } from './openApp'

const field = (screen: Screen) => screen.getByRole('searchbox', { name: 'Szukaj' })
const results = (screen: Screen) => screen.getByRole('region', { name: 'Wyniki wyszukiwania' })
const size = (element: HTMLElement | SVGElement) => parseFloat(getComputedStyle(element).fontSize)

test('typing "lekarz" answers when, and a tap on the answer opens that day', async () => {
  const family = familyOf('Krysia', 'Zosia')
  const visit = anEvent({
    title: 'Kardiolog, dr Nowak',
    date: '2027-01-12',
    startTime: '08:15:00',
    place: 'ul. Lipowa 3',
    note: 'Wziąć wyniki',
    concerns: family.families[0].members.slice(1),
  })
  const api = startFakeApi(family)
  api.events = [visit, anEvent({ title: 'Basen', date: '2027-01-12', startTime: '17:00:00' })]
  api.found['lekarz'] = { upcoming: [visit], past: [] }
  const screen = await openApp()

  await field(screen).fill('lekarz')

  await expect.element(results(screen).getByRole('heading', { name: '1 wydarzenie' })).toBeVisible()
  const result = results(screen).getByRole('button')
  await expect
    .element(result)
    .toHaveAccessibleName('12 stycznia 2027, 8:15 Wtorek, za 25 dni Kardiolog, dr Nowak Zosia ul. Lipowa 3 Wziąć wyniki')
  expect(dotColors(result)).toEqual(['rgb(0, 121, 140)'])
  await expect.element(dayPlan(screen)).not.toBeInTheDocument()
  await result.click()

  await expect.element(dayPlan(screen).getByRole('heading', { name: 'Wtorek, 12 stycznia 2027 za 25 dni' })).toHaveFocus()
  await expect.element(screen.getByRole('heading', { name: 'Styczeń 2027' })).toBeInTheDocument()
  await expect.element(dayPlan(screen).getByText('Basen')).toBeVisible()
  await expect.element(results(screen)).not.toBeInTheDocument()
  await expect.element(field(screen)).toHaveValue('')
})

test('the date and hour are the largest text of the results', async () => {
  const api = startFakeApi(ready)
  api.found['lekarz'] = {
    upcoming: [anEvent({ title: 'Okulista', date: '2026-12-21', startTime: '08:15:00', endTime: '09:00:00' })],
    past: [anEvent({ title: 'Dentysta', date: '2026-12-01' })],
  }
  const screen = await openApp()
  await field(screen).fill('lekarz')

  const answer = results(screen).getByText('21 grudnia, 8:15–9:00')
  await expect.element(answer).toBeVisible()
  await expect.element(results(screen).getByText('1 grudnia, cały dzień')).toBeVisible()
  const answers = [answer.element(), results(screen).getByText('1 grudnia, cały dzień').element()]
  const others = [...document.querySelectorAll<HTMLElement>('main *')].filter(
    (element) => [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE) && !answers.includes(element),
  )
  expect(size(answers[0]!)).toBe(size(answers[1]!))
  for (const other of others) expect(size(other), other.outerHTML).toBeLessThan(size(answers[0]!))
})

test('a Multi-day Event answers with all of its days, and one under way says when it ends and opens today', async () => {
  const api = startFakeApi(ready)
  api.events = [
    anEvent({ title: 'Wyjazd w góry', date: '2026-12-16', endDate: '2026-12-20' }),
    anEvent({ title: 'Wyjazd nad morze', date: '2026-12-27', endDate: '2027-01-02' }),
  ]
  api.found['wyjazd'] = { upcoming: api.events, past: [] }
  const screen = await openApp()
  await field(screen).fill('wyjazd')

  const [underWay, coming] = [results(screen).getByRole('button').first(), results(screen).getByRole('button').last()]
  await expect.element(underWay).toHaveAccessibleName('16–20 grudnia Trwa, koniec pojutrze Wyjazd w góry cała rodzina')
  await expect
    .element(coming)
    .toHaveAccessibleName('27 grudnia – 2 stycznia 2027 Niedziela, za 9 dni Wyjazd nad morze cała rodzina')
  await underWay.click()

  await expect.element(dayPlan(screen).getByRole('heading', { name: 'Piątek, 18 grudnia dziś' })).toHaveFocus()
  await expect.element(dayPlan(screen).getByText('16–20 grudnia, cała rodzina')).toBeVisible()
})

test('past events stand below the coming ones under their own heading', async () => {
  const api = startFakeApi(ready)
  api.found['dentysta'] = {
    upcoming: [anEvent({ title: 'Przegląd', date: '2026-12-21' }), anEvent({ title: 'Plomba', date: '2027-02-01' })],
    past: [anEvent({ title: 'Wyrwanie', date: '2026-12-01' }), anEvent({ title: 'Aparat', date: '2025-03-09' })],
  }
  const screen = await openApp()
  await field(screen).fill('dentysta')

  await expect.element(results(screen).getByRole('heading', { name: '4 wydarzenia' })).toBeVisible()
  const past = results(screen).getByRole('list', { name: 'Minione' })
  await expect.element(results(screen).getByRole('heading', { name: 'Minione' })).toBeVisible()
  await expect.element(past.getByRole('listitem')).toHaveLength(2)
  expect(results(screen).element().textContent).toMatch(/Przegląd.*Plomba.*Minione.*Wyrwanie.*Aparat/)
})

test('without past events there is no heading for them', async () => {
  const api = startFakeApi(ready)
  api.found['basen'] = { upcoming: Array.from({ length: 5 }, () => anEvent({ title: 'Basen', date: '2027-01-12' })), past: [] }
  const screen = await openApp()
  await field(screen).fill('basen')

  await expect.element(results(screen).getByRole('heading', { name: '5 wydarzeń' })).toBeVisible()
  await expect.element(results(screen).getByText('Minione')).not.toBeInTheDocument()
})

test('nothing found suggests what to type', async () => {
  startFakeApi(ready)
  const screen = await openApp()
  await field(screen).fill('hydraulik')

  await expect.element(results(screen).getByRole('heading', { name: 'Nie ma takiego wydarzenia' })).toBeVisible()
  await expect
    .element(results(screen).getByText('Spróbuj krótszego słowa, imienia albo nazwy miesiąca.'))
    .toBeVisible()
})

test('results start at the third character and "Wyczyść" brings the calendar back', async () => {
  const api = startFakeApi(ready)
  api.found['bas'] = { upcoming: [anEvent({ title: 'Basen', date: '2027-01-12' })], past: [] }
  const screen = await openApp()
  await expect.element(dayPlan(screen)).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'Wyczyść' })).not.toBeInTheDocument()

  await field(screen).fill('ba ')
  await expect.element(screen.getByRole('button', { name: 'Wyczyść' })).toBeVisible()
  await expect.element(dayPlan(screen)).toBeVisible()

  await field(screen).fill('bas')
  await expect.element(results(screen).getByText('Basen')).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'Dodaj' })).toBeVisible()

  await screen.getByRole('button', { name: 'Wyczyść' }).click()
  await expect.element(dayPlan(screen)).toBeVisible()
  await expect.element(field(screen)).toHaveValue('')
  await expect.element(field(screen)).toHaveFocus()
})

test('searching again after opening a result never takes the focus away from the field', async () => {
  const api = startFakeApi(ready)
  api.found['basen'] = { upcoming: [anEvent({ title: 'Basen', date: '2027-01-12' })], past: [] }
  const screen = await openApp()
  await field(screen).fill('basen')
  await results(screen).getByRole('button').click()
  await expect.element(dayPlan(screen)).toBeVisible()

  await field(screen).fill('basen')
  await expect.element(results(screen).getByText('Basen')).toBeVisible()
  await field(screen).fill('ba')

  await expect.element(dayPlan(screen)).toBeVisible()
  await expect.element(field(screen)).toHaveFocus()
})

test('a search that failed is not mistaken for one that found nothing', async () => {
  const api = startFakeApi(ready)
  api.found['basen'] = { upcoming: [anEvent({ title: 'Basen', date: '2027-01-12' })], past: [] }
  api.failures['/api/events/search'] = 500
  const screen = await openApp()
  await field(screen).fill('basen')
  await expect.element(screen.getByRole('alert').getByText(/Nie udało się wczytać wydarzeń/)).toBeVisible()
  await expect.element(screen.getByText('Nie ma takiego wydarzenia')).not.toBeInTheDocument()

  api.failures = {}
  await screen.getByRole('button', { name: 'Spróbuj ponownie' }).click()

  await expect.element(results(screen).getByText('Basen')).toBeVisible()
  await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
})

test('an event added while searching is shown on its day, not hidden behind the results', async () => {
  startFakeApi(ready)
  const screen = await openApp()
  await field(screen).fill('basen')
  await expect.element(results(screen)).toBeVisible()
  await screen.getByRole('button', { name: 'Dodaj' }).click()
  await screen.getByLabelText('Nazwa').fill('Basen')
  await screen.getByRole('button', { name: 'Zapisz' }).click()

  await expect.element(dayPlan(screen).getByText('Basen')).toBeVisible()
  await expect.element(field(screen)).toHaveValue('')
})

test('an answer never stands under a query it does not belong to', async () => {
  const api = startFakeApi(ready)
  api.found['lekarz'] = { upcoming: [anEvent({ title: 'Okulista', date: '2027-01-12' })], past: [] }
  const screen = await openApp()
  await field(screen).fill('basem')
  await expect.element(screen.getByText('Nie ma takiego wydarzenia')).toBeVisible()

  let release = () => {}
  const hold = () => (api.searchesHeldBy = new Promise((resolve) => (release = resolve)))
  hold()
  await field(screen).fill('lekarz')
  await expect.element(results(screen).getByRole('heading', { name: 'Szukam…' })).toBeVisible()
  await expect.element(screen.getByText('Nie ma takiego wydarzenia')).not.toBeInTheDocument()
  release()
  await expect.element(results(screen).getByText('Okulista')).toBeVisible()

  // A longer query only narrows the answer, which may stay meanwhile.
  hold()
  await field(screen).fill('lekarz sty')
  await expect.element(results(screen).getByText('Okulista')).toBeVisible()
  await field(screen).fill('basen')
  await expect.element(results(screen).getByRole('heading', { name: 'Szukam…' })).toBeVisible()
  await expect.element(results(screen).getByText('Okulista')).not.toBeInTheDocument()
  release()
})

test('the events of an opened day come into view even when they load slowly', async () => {
  document.documentElement.style.setProperty('--font-scale', '1.45')
  const visits = ['Okulista', 'Basen'].map((title) => anEvent({ title, date: '2027-01-31', place: 'ul. Lipowa 3' }))
  const api = startFakeApi(ready)
  api.events = visits
  api.found['okulista'] = { upcoming: visits.slice(0, 1), past: [] }
  const screen = await openApp()
  await field(screen).fill('okulista')
  await expect.element(results(screen).getByRole('button')).toBeVisible()
  let release = () => {}
  api.eventsHeldBy = new Promise((resolve) => (release = resolve))
  await results(screen).getByRole('button').click()
  await expect.element(dayPlan(screen).getByRole('heading')).toHaveFocus()
  release()

  const last = dayPlan(screen).getByRole('listitem').last()
  await expect.element(last).toBeInTheDocument()
  const add = screen.getByRole('button', { name: 'Dodaj' }).element()
  await expect
    .poll(() => last.element().getBoundingClientRect().bottom)
    .toBeLessThanOrEqual(add.getBoundingClientRect().top)
})
