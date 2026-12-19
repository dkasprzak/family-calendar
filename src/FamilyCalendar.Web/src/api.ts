export type MyFamily = {
  id: string
  name: string
  member: { id: string; name: string; role: 'owner' | 'member' }
}

export type FamilyNeeded = { status: 'familyNeeded'; email: string; families: [] }
export type Ready = { status: 'ready'; email: string; families: [MyFamily, ...MyFamily[]] }

/** Dates are "2026-12-18" and hours "10:00:00", as a calendar and a clock in Warsaw show them. */
export type CalendarEvent = {
  id: string
  familyId: string
  title: string
  date: string
  /** Null means the whole day. */
  startTime: string | null
  endTime: string | null
  place: string | null
  note: string | null
}

/** Who is using this device and what they still have to do before the Calendar. */
export type Me = { status: 'loggedOut' } | { status: 'consentNeeded'; email: string } | FamilyNeeded | Ready

/** The API answered, but not with a success. */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`The API answered with ${status}`)
    this.status = status
  }
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(path, init)
  if (!response.ok) throw new ApiError(response.status)
  return response
}

const post = (path: string, body: object = {}) =>
  send(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

export const api = {
  me: async (): Promise<Me> => (await send('/api/me')).json(),
  requestLogin: async (email: string): Promise<{ loginId: string }> =>
    (await post('/api/login', { email })).json(),
  enterCode: (loginId: string, code: string) => post('/api/login/code', { loginId, code }),
  openLink: (token: string) => post('/api/login/link', { token }),
  createAccount: (confirmations: { isAtLeast16: boolean; consentsToHealthData: boolean }) =>
    post('/api/account', confirmations),
  createFamily: (family: { id: string; name: string; memberName: string }) => post('/api/families', family),
  /** In the order they happen. */
  events: async (query: { from?: string; to?: string; take?: number }): Promise<CalendarEvent[]> => {
    const params = new URLSearchParams(Object.entries(query).map(([name, value]) => [name, String(value)]))
    return (await send(`/api/events?${params}`)).json()
  },
  createEvent: (event: CalendarEvent) => post('/api/events', event),
  logOut: () => post('/api/logout'),
}
