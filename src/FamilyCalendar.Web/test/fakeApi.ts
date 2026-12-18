import { http, HttpResponse } from 'msw/http'
import { setupWorker } from 'msw/browser'
import type { LoggedIn, Me } from '../src/api'

export const worker = setupWorker()

export const loggedOut: Me = { status: 'loggedOut' }
export const consentNeeded: Me = { status: 'consentNeeded', email: 'krysia@example.com' }
export const familyNeeded: LoggedIn = { status: 'familyNeeded', email: 'krysia@example.com', families: [] }
export const ready: LoggedIn = {
  status: 'ready',
  email: 'krysia@example.com',
  families: [{ id: 'f1', name: 'Nowakowie', member: { id: 'm1', name: 'Krysia', role: 'owner' } }],
}

/**
 * Stands in for the API and remembers what the app did, like the real one.
 * The email always carries the code 123456 and the link token "good-token".
 */
export function startFakeApi(initial: Me) {
  let me = initial
  const state = {
    sentTo: [] as string[],
    /** The id in every request to create a Family, failed ones included. */
    familyIds: [] as unknown[],
    /** Replace to make an endpoint fail with this status. */
    failures: {} as Partial<Record<string, number>>,
    set me(value: Me) {
      me = value
    },
  }

  const post = (path: string, handle: (body: Record<string, unknown>) => Response) =>
    http.post(path, async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>
      if (path === '/api/families') state.familyIds.push(body.id)
      const failure = state.failures[path]
      return failure ? problem(failure) : handle(body)
    })
  const noContent = () => new HttpResponse(null, { status: 204 })
  const problem = (status: number) => HttpResponse.json({ status }, { status })

  worker.use(
    http.get('/api/me', () => {
      const failure = state.failures['/api/me']
      return failure ? problem(failure) : HttpResponse.json(me)
    }),
    post('/api/login', (body) => {
      state.sentTo.push(String(body.email))
      return HttpResponse.json({ loginId: `login-${state.sentTo.length}` }, { status: 202 })
    }),
    post('/api/login/code', (body) => {
      if (body.loginId !== `login-${state.sentTo.length}`) return problem(410)
      if (body.code !== '123456') return problem(400)
      me = consentNeeded
      return noContent()
    }),
    post('/api/login/link', (body) => {
      if (body.token !== 'good-token') return problem(410)
      me = consentNeeded
      return noContent()
    }),
    post('/api/account', (body) => {
      if (body.isAtLeast16 !== true || body.consentsToHealthData !== true) return problem(400)
      me = familyNeeded
      return noContent()
    }),
    post('/api/families', (body) => {
      me = {
        ...ready,
        families: [
          {
            id: 'f1',
            name: String(body.name),
            member: { id: 'm1', name: String(body.memberName), role: 'owner' },
          },
        ],
      }
      return HttpResponse.json({ id: 'f1' }, { status: 201 })
    }),
    post('/api/logout', () => {
      me = loggedOut
      return noContent()
    }),
  )

  return state
}
