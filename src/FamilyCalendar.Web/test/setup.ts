import { afterEach, beforeAll, beforeEach } from 'vitest'
import { worker } from './fakeApi'

beforeAll(() => worker.start({ quiet: true, onUnhandledFrame: 'bypass' }))

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  worker.resetHandlers()
  document.documentElement.style.removeProperty('--font-scale')
})
