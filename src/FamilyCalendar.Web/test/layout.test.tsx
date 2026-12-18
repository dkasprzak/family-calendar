import { expect, test } from 'vitest'
import type { Me } from '../src/api'
import { consentNeeded, familyNeeded, loggedOut, ready, startFakeApi } from './fakeApi'
import { openApp } from './openApp'

type Screen = Awaited<ReturnType<typeof openApp>>

const longName: Me = {
  ...ready,
  families: [
    {
      id: 'f1',
      name: 'Brzęczyszczykiewiczowie-Konstantynopolitańczykowianeczkowie',
      member: { id: 'm1', name: 'Krysia', role: 'owner' },
    },
  ],
}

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
  ['calendar', longName, '/', async () => {}],
]

const cases = screens.flatMap((screen) => [0.875, 1, 1.2, 1.45].map((scale) => [...screen, scale] as const))

test.for(cases)('%s fits a 360 px phone', async ([, me, path, reach, scale]) => {
  startFakeApi(me)
  document.documentElement.style.setProperty('--font-scale', String(scale))
  const screen = await openApp(path)
  await expect.element(screen.getByRole('heading', { level: 1 })).toBeVisible()
  await reach(screen)

  expect(window.innerWidth).toBe(360)
  expect(parseFloat(getComputedStyle(document.documentElement).fontSize)).toBeCloseTo(16 * scale)
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360)

  const targets = [...document.querySelectorAll('button, a, label:has(input), input:not([type=checkbox])')]
  expect(targets.length).toBeGreaterThan(0)
  for (const target of targets) {
    const { height, left, right } = target.getBoundingClientRect()
    expect(height, target.outerHTML).toBeGreaterThanOrEqual(48)
    expect(left, target.outerHTML).toBeGreaterThanOrEqual(0)
    expect(right, target.outerHTML).toBeLessThanOrEqual(360)
  }
})
