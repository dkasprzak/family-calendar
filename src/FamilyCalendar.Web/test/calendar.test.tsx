import { expect, test, vi } from 'vitest'
import type { CalendarEvent, Ready } from '../src/api'
import { anEvent, familyOf, loggedOut, ready, startFakeApi } from './fakeApi'
import { dayPlan as plan, dotColors, openApp, type Screen } from './openApp'

const later = (screen: Screen) => screen.getByRole('region', { name: 'Potem' })
const month = (screen: Screen, name: string) => screen.getByRole('heading', { name, exact: true })
const day = (screen: Screen, name: RegExp) => screen.getByRole('button', { name })
const today = (screen: Screen) => screen.getByRole('button', { name: 'Dziś', exact: true })

function swipe(target: Element, dx: number, dy = 0) {
  const at = (clientX: number, clientY: number) => new Touch({ identifier: 1, target, clientX, clientY })
  const fire = (type: string, touch: Touch) =>
    target.dispatchEvent(
      new TouchEvent(type, {
        bubbles: true,
        touches: type === 'touchend' ? [] : [touch],
        changedTouches: [touch],
      }),
    )
  fire('touchstart', at(180, 300))
  fire('touchend', at(180 + dx, 300 + dy))
}

test('opens on the current month and the plan for today', async () => {
  const api = startFakeApi(ready)
  api.events = [
    anEvent({ title: 'Wywiadówka', date: '2026-12-18', startTime: '17:45:00', endTime: '18:30:00', place: 'Szkoła nr 4', note: 'Sala 12' }),
    anEvent({ title: 'Imieniny', date: '2026-12-18' }),
    anEvent({ title: 'Okulista', date: '2027-01-12', startTime: '08:15:00' }),
  ]
  const screen = await openApp()

  await expect.element(month(screen, 'Grudzień 2026')).toBeVisible()
  await expect.element(plan(screen).getByRole('heading', { name: 'Piątek, 18 grudnia dziś' })).toBeVisible()
  await expect.element(plan(screen).getByText('17:45–18:30, cała rodzina')).toBeVisible()
  await expect.element(plan(screen).getByText('Szkoła nr 4')).toBeVisible()
  await expect.element(plan(screen).getByText('Sala 12')).toBeVisible()
  await expect.element(plan(screen).getByText('Cały dzień, cała rodzina')).toBeVisible()
  await expect.element(plan(screen).getByText('Okulista')).not.toBeInTheDocument()
  await expect.element(today(screen)).not.toBeInTheDocument()
})

test('today is the day in Warsaw', async () => {
  vi.setSystemTime('2026-12-18T23:30:00Z')
  startFakeApi(ready)
  const screen = await openApp()

  await expect.element(plan(screen).getByRole('heading', { name: 'Sobota, 19 grudnia dziś' })).toBeVisible()
})

test('a calendar left open overnight moves on to the new day', async () => {
  startFakeApi(ready)
  const screen = await openApp()
  await expect.element(plan(screen).getByRole('heading', { name: /18 grudnia dziś/ })).toBeVisible()

  vi.setSystemTime('2026-12-19T06:00:00Z')
  document.dispatchEvent(new Event('visibilitychange'))

  await expect.element(plan(screen).getByRole('heading', { name: /19 grudnia dziś/ })).toBeVisible()
})

test('a day in the grid says its date and events, and shows them after a tap', async () => {
  const api = startFakeApi(ready)
  api.events = [
    anEvent({ title: 'Basen', date: '2026-12-22', startTime: '17:00:00' }),
    anEvent({ title: 'Imieniny', date: '2026-12-22' }),
  ]
  const screen = await openApp()
  await expect.element(day(screen, /^wtorek, 22 grudnia: Imieniny, 17:00 Basen$/)).toBeVisible()
  await expect.element(day(screen, /^środa, 23 grudnia: nic nie zapisano$/)).toBeVisible()
  await expect.element(day(screen, /^piątek, 18 grudnia/)).toHaveAttribute('aria-current', 'date')

  await day(screen, /^wtorek, 22 grudnia/).click()

  await expect.element(day(screen, /^wtorek, 22 grudnia/)).toHaveAttribute('aria-pressed', 'true')
  await expect.element(plan(screen).getByRole('heading', { name: 'Wtorek, 22 grudnia za 4 dni' })).toBeVisible()
  await expect.element(plan(screen).getByText('Basen')).toBeVisible()
  await today(screen).click()
  await expect.element(plan(screen).getByRole('heading', { name: /18 grudnia dziś/ })).toBeVisible()
})

const people = (family: Ready, ...names: string[]): CalendarEvent['concerns'] =>
  family.families[0].members.filter(({ name }) => names.includes(name))

const raspberry = 'rgb(184, 36, 90)'
const teal = 'rgb(0, 121, 140)'
const rust = 'rgb(152, 74, 0)'
const green = 'rgb(28, 124, 66)'

test('the plan and "Potem" name the people an event concerns, next to their colors', async () => {
  const family = familyOf('Krysia', 'Zosia', 'Antek')
  const api = startFakeApi(family)
  api.events = [
    anEvent({ title: 'Basen', date: '2026-12-18', startTime: '17:00:00', concerns: people(family, 'Zosia', 'Antek') }),
    anEvent({ title: 'Okulista', date: '2027-01-12', concerns: people(family, 'Krysia') }),
    anEvent({ title: 'Wigilia', date: '2026-12-24' }),
  ]
  const screen = await openApp()

  const basen = plan(screen).getByText('17:00, Zosia, Antek')
  await expect.element(basen).toBeVisible()
  expect(dotColors(basen)).toEqual([teal, rust])
  const okulista = later(screen).getByRole('button', { name: 'Wtorek, 12 stycznia 2027: Okulista. Cały dzień, Krysia' })
  await expect.element(okulista.getByText('Cały dzień, Krysia', { exact: true })).toBeVisible()
  expect(dotColors(okulista)).toEqual([raspberry])
  expect(dotColors(later(screen).getByText('Cały dzień, cała rodzina'))).toEqual([])
})

test('dots under a date show who is busy, each person once and always in the same order', async () => {
  const family = familyOf('Krysia', 'Zosia', 'Antek')
  const api = startFakeApi(family)
  api.events = [
    anEvent({ title: 'Kino', date: '2026-12-21', startTime: '10:00:00', concerns: people(family, 'Antek') }),
    anEvent({ title: 'Basen', date: '2026-12-21', startTime: '17:00:00', concerns: people(family, 'Zosia', 'Antek') }),
    anEvent({ title: 'Wigilia', date: '2026-12-24' }),
  ]
  const screen = await openApp()
  await expect.element(day(screen, /^czwartek, 24 grudnia: Wigilia/)).toBeVisible()

  expect(dotColors(day(screen, /^poniedziałek, 21 grudnia/))).toEqual([teal, rust])
  expect(dotColors(day(screen, /^czwartek, 24 grudnia/))).toEqual([raspberry, teal, rust])
  expect(dotColors(day(screen, /^piątek, 25 grudnia/))).toEqual([])
})

test('at most four dots fit under a date and the rest is a number', async () => {
  const family = familyOf('Krysia', 'Zosia', 'Antek', 'Marek', 'Ola', 'Babcia')
  const api = startFakeApi(family)
  api.events = [
    anEvent({ title: 'Kino', date: '2026-12-21', concerns: people(family, 'Krysia', 'Zosia', 'Antek', 'Marek') }),
    anEvent({ title: 'Wigilia', date: '2026-12-24' }),
  ]
  const screen = await openApp()
  await expect.element(day(screen, /^czwartek, 24 grudnia: Wigilia/)).toBeVisible()

  for (const name of [/^poniedziałek, 21 grudnia/, /^czwartek, 24 grudnia/]) {
    expect(dotColors(day(screen, name))).toEqual([raspberry, teal, rust, green])
  }
  await expect.element(day(screen, /^czwartek, 24 grudnia/).getByText('+2')).toBeVisible()
  await expect.element(day(screen, /^poniedziałek, 21 grudnia/).getByText(/\+/)).not.toBeInTheDocument()
})

test('the month changes with labelled buttons, and "Dziś" leads back', async () => {
  startFakeApi(ready)
  const screen = await openApp()
  await screen.getByRole('button', { name: 'Następny miesiąc: styczeń' }).click()

  await expect.element(month(screen, 'Styczeń 2027')).toBeVisible()
  await today(screen).click()
  await expect.element(month(screen, 'Grudzień 2026')).toBeVisible()
  await expect.element(today(screen)).not.toBeInTheDocument()

  await screen.getByRole('button', { name: 'Poprzedni miesiąc: listopad' }).click()
  await expect.element(month(screen, 'Listopad 2026')).toBeVisible()
})

test('the month changes with a horizontal swipe, not with scrolling', async () => {
  startFakeApi(ready)
  const screen = await openApp()
  await expect.element(month(screen, 'Grudzień 2026')).toBeVisible()
  const grid = () => day(screen, /^\S+, 15 /).element()

  swipe(grid(), -90)
  await expect.element(month(screen, 'Styczeń 2027')).toBeVisible()
  swipe(grid(), 90)
  await expect.element(month(screen, 'Grudzień 2026')).toBeVisible()
  swipe(grid(), -70, 200)
  swipe(grid(), -20)
  await expect.element(month(screen, 'Grudzień 2026')).toBeVisible()
})

test('a past day can be opened', async () => {
  const api = startFakeApi(ready)
  api.events = [anEvent({ title: 'Szczepienie', date: '2026-11-09', startTime: '12:30:00' })]
  const screen = await openApp()
  await screen.getByRole('button', { name: /^Poprzedni miesiąc/ }).click()
  await day(screen, /^poniedziałek, 9 listopada: 12:30 Szczepienie/).click()

  await expect.element(plan(screen).getByRole('heading', { name: 'Poniedziałek, 9 listopada 39 dni temu' })).toBeVisible()
  await expect.element(plan(screen).getByText('Szczepienie')).toBeVisible()
})

test('"Potem" shows a few next events, can be unfolded, and opens their day', async () => {
  const api = startFakeApi(ready)
  api.events = [
    anEvent({ title: 'Dzisiejsze', date: '2026-12-18' }),
    ...Array.from({ length: 8 }, (_, i) => anEvent({ title: `Zajęcia ${i + 1}`, date: `2027-01-0${i + 1}`, startTime: '09:00:00' })),
  ]
  const screen = await openApp()
  const rows = later(screen).getByRole('listitem')
  await expect.element(rows).toHaveLength(6)
  await expect.element(later(screen).getByText('Dzisiejsze')).not.toBeInTheDocument()

  await screen.getByRole('button', { name: 'Pokaż więcej' }).click()
  await expect.element(rows).toHaveLength(8)
  await expect.element(screen.getByRole('button', { name: 'Pokaż więcej' })).not.toBeInTheDocument()

  await later(screen).getByRole('button', { name: /Zajęcia 8/ }).click()
  await expect.element(month(screen, 'Styczeń 2027')).toBeVisible()
  await expect.element(plan(screen).getByRole('heading', { name: 'Piątek, 8 stycznia 2027 za 21 dni' })).toBeVisible()
  await expect.element(later(screen)).not.toBeInTheDocument()
})

test('a new family is invited to add its first event; an empty day of an older one is just empty', async () => {
  const api = startFakeApi(ready)
  const screen = await openApp()
  await expect.element(screen.getByText(/pierwsze wydarzenie/)).toBeVisible()
  await screen.unmount()

  api.events = [anEvent({ title: 'Szczepienie', date: '2025-03-09' })]
  const second = await openApp()
  await expect.element(second.getByText('Nic nie zapisano na ten dzień.')).toBeVisible()
  await expect.element(second.getByText(/pierwsze wydarzenie/)).not.toBeInTheDocument()
})

test('events that could not be loaded are not mistaken for an empty calendar', async () => {
  const api = startFakeApi(ready)
  api.events = [anEvent({ title: 'Wywiadówka', date: '2026-12-18' })]
  api.failures['/api/events'] = 500
  const screen = await openApp()
  await expect.element(screen.getByRole('alert').getByText(/Nie udało się wczytać wydarzeń/)).toBeVisible()
  await expect.element(screen.getByText(/Nic nie zapisano/)).not.toBeInTheDocument()
  await expect.element(day(screen, /^piątek, 18 grudnia$/)).toBeVisible()

  api.failures = {}
  await screen.getByRole('button', { name: 'Spróbuj ponownie' }).click()

  await expect.element(plan(screen).getByText('Wywiadówka')).toBeVisible()
  await expect.element(screen.getByRole('alert')).not.toBeInTheDocument()
})

test('a session that ended meanwhile leads from the calendar to the login screen', async () => {
  const api = startFakeApi(ready)
  const screen = await openApp()
  await expect.element(screen.getByText(/pierwsze wydarzenie/)).toBeVisible()

  api.me = loggedOut
  api.failures['/api/events'] = 401
  await screen.getByRole('button', { name: /^Następny miesiąc/ }).click()

  await expect.element(screen.getByLabelText('Twój e-mail')).toBeVisible()
})

test('whoever logs in next on this device never sees the events of the person before', async () => {
  const api = startFakeApi(ready)
  api.events = [anEvent({ title: 'Wywiadówka', date: '2026-12-18' })]
  const screen = await openApp()
  await expect.element(plan(screen).getByText('Wywiadówka')).toBeVisible()
  api.me = loggedOut
  api.failures['/api/events'] = 401
  await screen.getByRole('button', { name: /^Następny miesiąc/ }).click()
  await screen.getByLabelText('Twój e-mail').fill('jan@example.com')
  await screen.getByRole('button', { name: 'Wyślij kod' }).click()
  await screen.getByLabelText('Kod z e-maila').fill('123456')
  await screen.getByRole('button', { name: 'Zaloguj się' }).click()
  await screen.getByRole('checkbox', { name: /co najmniej 16 lat/ }).click()
  await screen.getByRole('checkbox', { name: /o zdrowiu/ }).click()
  await screen.getByRole('button', { name: 'Dalej' }).click()
  await screen.getByLabelText('Nazwa rodziny').fill('Kowalscy')
  await screen.getByLabelText('Twoje imię').fill('Jan')
  api.failures = { '/api/events': 500 }
  await screen.getByRole('button', { name: 'Załóż rodzinę' }).click()

  await expect.element(screen.getByText(/Nie udało się wczytać wydarzeń/)).toBeVisible()
  await expect.element(screen.getByText('Wywiadówka')).not.toBeInTheDocument()
})

test('unfolding "Potem" keeps the focus on its button while more events load', async () => {
  const api = startFakeApi(ready)
  api.events = Array.from({ length: 30 }, (_, i) => anEvent({ title: `Zajęcia ${i + 1}`, date: '2027-01-08' }))
  const screen = await openApp()
  const more = screen.getByRole('button', { name: 'Pokaż więcej' })
  await expect.element(more).toBeVisible()
  let release = () => {}
  api.eventsHeldBy = new Promise((resolve) => (release = resolve))
  await more.click()
  await expect.element(screen.getByRole('button', { name: 'Chwileczkę…' })).toHaveFocus()
  release()

  await expect.element(later(screen).getByRole('listitem')).toHaveLength(26)
  await expect.element(more).toHaveFocus()
})
