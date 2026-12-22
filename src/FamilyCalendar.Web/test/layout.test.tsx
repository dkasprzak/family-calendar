import { expect, test } from 'vitest'
import { hasAccount, type Me, type TextSize } from '../src/api'
import { anEvent, consentNeeded, familyNeeded, familyOf, loggedOut, startFakeApi } from './fakeApi'
import { openApp, type Screen } from './openApp'

const unbroken = 'Konstantynopolitańczykowianeczka'.repeat(3)
const longFamilyName = 'Brzęczyszczykiewiczowie-Konstantynopolitańczykowianeczkowie'
const invite = { familyName: longFamilyName, memberName: unbroken.slice(0, 40), invitedBy: unbroken.slice(0, 40) }

// Twelve people, some with the longest name there can be: the most dots, the widest "+8", the longest chips.
const big = familyOf('Krysia', unbroken.slice(0, 40), ...Array.from({ length: 10 }, (_, i) => `Aleksandra ${i}`))
const bigFamily: Me = {
  ...big,
  families: [{ ...big.families[0], name: longFamilyName }],
}

const long = { title: unbroken, startTime: '10:00:00', endTime: '11:30:00', place: unbroken, note: unbroken }
const events = [
  ...['2026-12-18', '2027-11-30'].map((date) =>
    anEvent({ ...long, date, concerns: big.families[0].members.slice(0, 3) }),
  ),
  ...['2026-12-19', '2026-12-20', '2026-12-21', '2027-10-31'].map((date) => anEvent({ title: 'Wigilia', date })),
  // Two Multi-day Events at once, across the end of a week and of a month, beside a day full of dots.
  anEvent({ ...long, startTime: null, endTime: null, date: '2026-12-18', endDate: '2027-01-03' }),
  anEvent({ title: unbroken, date: '2026-12-20', endDate: '2027-02-02', concerns: big.families[0].members.slice(1, 2) }),
  anEvent({ title: unbroken, date: '2026-12-21', endDate: '2026-12-22' }),
]

const screens: [name: string, me: Me, path: string, reach: (screen: Screen) => Promise<unknown>][] = [
  ['login', loggedOut, '/', (s) => s.getByRole('button', { name: 'Wyślij kod' }).click()],
  [
    'code',
    loggedOut,
    '/',
    async (s) => {
      await s.getByLabelText('Twój e-mail').fill('bardzo.dlugi.adres.krystyny.nowakowskiej@poczta.example.com')
      await s.getByRole('button', { name: 'Wyślij kod' }).click()
      await s.getByRole('button', { name: 'Zaloguj się' }).click()
    },
  ],
  ['link', loggedOut, '/login/link#good-token', async () => {}],
  ['consent', consentNeeded, '/', (s) => s.getByRole('button', { name: 'Dalej' }).click()],
  ['family', familyNeeded, '/', (s) => s.getByRole('button', { name: 'Załóż rodzinę' }).click()],
  ['calendar', bigFamily, '/', (s) => expect.element(s.getByRole('listitem').first()).toBeVisible()],
  [
    'search',
    bigFamily,
    '/',
    async (s) => {
      await s.getByRole('searchbox').fill('lekarz październik')
      await expect.element(s.getByRole('heading', { name: 'Minione' })).toBeInTheDocument()
    },
  ],
  [
    'nothing found',
    bigFamily,
    '/',
    async (s) => {
      await s.getByRole('searchbox').fill(unbroken)
      await expect.element(s.getByText('Nie ma takiego wydarzenia')).toBeVisible()
    },
  ],
  [
    'settings',
    bigFamily,
    '/',
    async (s) => {
      await s.getByRole('button', { name: 'Ustawienia' }).click()
      await expect.element(s.getByRole('heading', { name: 'Ustawienia' })).toBeVisible()
    },
  ],
  [
    'members',
    bigFamily,
    '/',
    async (s) => {
      await s.getByRole('button', { name: 'Ustawienia' }).click()
      await s.getByRole('button', { name: 'Zmień członków rodziny' }).click()
      await s.getByRole('button', { name: /^Więcej: Konst/ }).click()
      await s.getByRole('menuitem', { name: 'Zmień imię' }).click()
      await s.getByLabelText('Imię', { exact: true }).fill('')
      await s.getByRole('button', { name: 'Zapisz' }).click()
      await expect.element(s.getByText('Wpisz imię.')).toBeVisible()
    },
  ],
  [
    'members with invites',
    bigFamily,
    '/',
    async (s) => {
      await s.getByRole('button', { name: 'Ustawienia' }).click()
      await s.getByRole('button', { name: 'Zmień członków rodziny' }).click()
      await expect.element(s.getByText(/^Zaproszenie ważne do/).first()).toBeVisible()
      await s.getByRole('button', { name: /^Więcej: Konst/ }).click()
      await s.getByRole('menuitem', { name: 'Zaproś' }).click()
      await expect.element(s.getByLabelText(/^Link dla: Konst/)).toBeVisible()
    },
  ],
  [
    'menu of a member',
    bigFamily,
    '/',
    async (s) => {
      await s.getByRole('button', { name: 'Ustawienia' }).click()
      await s.getByRole('button', { name: 'Zmień członków rodziny' }).click()
      // The widest the menu gets, for a person whose link works.
      await s.getByRole('button', { name: 'Więcej: Aleksandra 0' }).click()
      await expect.element(s.getByRole('menuitem', { name: 'Unieważnij zaproszenie' })).toBeVisible()
    },
  ],
  [
    'invite',
    loggedOut,
    '/invite#valid',
    (s) => expect.element(s.getByRole('button', { name: 'Dołącz' })).toBeVisible(),
  ],
  [
    'invite that no longer works',
    loggedOut,
    '/invite#expired',
    (s) => expect.element(s.getByRole('heading', { name: 'To zaproszenie wygasło' })).toBeVisible(),
  ],
  [
    'invite to the family one is in',
    bigFamily,
    '/invite#own-family',
    async (s) => {
      await s.getByRole('button', { name: 'Dołącz' }).click()
      await expect.element(s.getByRole('heading', { name: 'Już jesteś w tej rodzinie' })).toBeVisible()
    },
  ],
  [
    'new event',
    bigFamily,
    '/',
    async (s) => {
      await s.getByRole('button', { name: 'Dodaj' }).click()
      await s.getByRole('button', { name: /^Konst/ }).click()
      await s.getByLabelText('Godzina').fill('10:00')
      await s.getByRole('button', { name: /^Dodaj miejsce/ }).click()
      await s.getByRole('button', { name: 'Zapisz' }).click()
      await expect.element(s.getByText(/^Wpisz nazwę/)).toBeVisible()
    },
  ],
  [
    'new Multi-day Event',
    bigFamily,
    '/',
    async (s) => {
      await s.getByRole('button', { name: 'Dodaj' }).click()
      // The longest the chosen days can read, and the row that names the error.
      await s.getByRole('button', { name: /^niedziela, 27 grudnia/ }).click()
      await s.getByLabelText('Do kiedy').fill('2027-09-30')
      await expect.element(s.getByText('27 grudnia – 30 września 2027')).toBeVisible()
      await s.getByLabelText('Do kiedy').fill('2026-12-20')
      await expect.element(s.getByText(/^Wybierz dzień/)).toBeVisible()
    },
  ],
]

const scales = [0.875, 1, 1.2, 1.45]
const textSizeAt: Record<number, TextSize> = { 0.875: 'small', 1: 'standard', 1.2: 'large', 1.45: 'extraLarge' }

/**
 * Makes the text this many times larger: with an Account through its own text size, which the returned `me` carries,
 * and without one as if the phone were set so.
 */
function scaleText(me: Me, scale: number): Me {
  if (hasAccount(me)) return { ...me, textSize: textSizeAt[scale]! }
  document.documentElement.style.setProperty('--font-scale', String(scale))
  return me
}

const months = [
  'Grudzień',
  'Styczeń',
  'Luty',
  'Marzec',
  'Kwiecień',
  'Maj',
  'Czerwiec',
  'Lipiec',
  'Sierpień',
  'Wrzesień',
  'Październik',
  'Listopad',
]

const cases = screens.flatMap((screen) => scales.map((scale) => [...screen, scale] as const))

test.for(cases)('%s fits a 360 px phone', async ([, me, path, reach, scale]) => {
  const api = startFakeApi(scaleText(me, scale))
  api.events = events
  api.invites = {
    valid: { ...invite, state: 'valid', familyName: 'Kowalscy' },
    expired: { ...invite, state: 'expired' },
    'own-family': { ...invite, state: 'valid' },
  }
  api.inviteStatuses = big.families[0].members
    .slice(1)
    .map(({ id }, i) => ({ memberId: id, activeUntil: i % 2 ? '2027-09-30T09:00:00Z' : null }))
  api.found['lekarz październik'] = {
    upcoming: [...events, anEvent({ ...long, date: '2027-10-30' })],
    past: [anEvent({ ...long, date: '2025-10-30' })],
  }
  const screen = await openApp(path)
  await expect.element(screen.getByRole('heading', { level: 1 })).toBeVisible()
  await reach(screen)

  expectToFit(scale)
})

const grids = ['calendar', 'new event'].flatMap((where) => scales.map((scale) => [where, scale] as const))

test.for(grids)('every month of the year fits in the %s at text size %f', async ([where, scale]) => {
  startFakeApi(scaleText(bigFamily, scale)).events = events
  const screen = await openApp()
  if (where === 'new event') await screen.getByRole('button', { name: 'Dodaj' }).click()

  for (const name of months) {
    const heading = screen.getByRole('heading', { name: new RegExp(`^${name} 20`) })
    await expect.element(heading).toBeVisible()
    const { scrollWidth, clientWidth, clientHeight } = heading.element()
    expect(scrollWidth, name).toBeLessThanOrEqual(clientWidth)
    expect(clientHeight, name).toBeLessThan(parseFloat(getComputedStyle(heading.element()).fontSize) * 2)
    // The new month slides in; only where it stops matters.
    await Promise.all(document.getAnimations().map((animation) => animation.finished))
    expectToFit(scale)
    await screen.getByRole('button', { name: /^Następny miesiąc/ }).click()
  }
})

function expectToFit(scale: number) {
  expect(window.innerWidth).toBe(360)
  for (const hint of document.querySelectorAll('.time-cell span')) {
    const label = hint.parentElement!.querySelector('label')!
    expect(label.getBoundingClientRect().right, label.outerHTML).toBeLessThan(hint.getBoundingClientRect().left)
  }
  for (const dots of document.querySelectorAll('.days :is(.dots, .bars)')) {
    const day = dots.parentElement!.getBoundingClientRect()
    const { left, right, bottom } = dots.getBoundingClientRect()
    expect(left).toBeGreaterThanOrEqual(day.left)
    expect(right).toBeLessThanOrEqual(day.right)
    expect(bottom).toBeLessThanOrEqual(day.bottom)
  }
  expect(parseFloat(getComputedStyle(document.documentElement).fontSize)).toBeCloseTo(16 * scale)
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360)

  const targets = [...document.querySelectorAll('button, a, label:has(input), input:not([type=checkbox], [type=radio]), textarea')]
  expect(targets.length).toBeGreaterThan(0)
  for (const target of targets) {
    const { width, height, left, right } = target.getBoundingClientRect()
    expect(height, target.outerHTML).toBeGreaterThanOrEqual(48)
    expect(width, target.outerHTML).toBeGreaterThanOrEqual(48)
    expect(left, target.outerHTML).toBeGreaterThanOrEqual(0)
    expect(right, target.outerHTML).toBeLessThanOrEqual(360)
  }
}
