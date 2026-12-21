import { afterEach, beforeAll, beforeEach, vi } from 'vitest'
import { worker } from './fakeApi'

beforeAll(() => worker.start({ quiet: true, onUnhandledFrame: 'bypass' }))

beforeEach(() => {
  localStorage.clear()
  // Friday, 18 December 2026, 10:00 in Warsaw. Only the date is frozen; timers run as usual.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-18T09:00:00Z') })
})

afterEach(() => {
  worker.resetHandlers()
  vi.useRealTimers()
  document.documentElement.style.removeProperty('--font-scale')
  delete document.documentElement.dataset.textSize
})
