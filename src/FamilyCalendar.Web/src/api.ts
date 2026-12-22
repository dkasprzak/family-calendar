/** A Member as the rest of their Family sees them; DESIGN.md says how the colors look. */
export type Person = {
  id: string
  name: string
  color: 'raspberry' | 'teal' | 'rust' | 'green' | 'violet' | 'magenta' | 'olive' | 'brown'
}

export type MyFamily = {
  id: string
  name: string
  /** Who I am in this Family. */
  member: { id: string; name: string; role: 'owner' | 'member' }
  /** Everybody, me included, always in the same order. */
  members: Person[]
}

/** How large the person wants text, on every device; it multiplies the size set on their phone. */
export type TextSize = 'small' | 'standard' | 'large' | 'extraLarge'

export type FamilyNeeded = { status: 'familyNeeded'; email: string; textSize: TextSize; families: [] }
export type Ready = { status: 'ready'; email: string; textSize: TextSize; families: [MyFamily, ...MyFamily[]] }

/** Dates are "2026-12-18" and hours "10:00:00", as a calendar and a clock in Warsaw show them. */
export type CalendarEvent = {
  id: string
  familyId: string
  title: string
  /** The first day. */
  date: string
  /** The last day of a Multi-day Event, which has no hours; null means one day. */
  endDate: string | null
  /** Null means the whole day. */
  startTime: string | null
  endTime: string | null
  place: string | null
  note: string | null
  /** In the order of the Family; empty means the whole of it. */
  concerns: Person[]
}

/** What a search found: from today on, the nearest first, and the past, the latest first. */
export type Found = { upcoming: CalendarEvent[]; past: CalendarEvent[] }

/** What the link says to whoever holds it; `invitedBy` is the Owner to ask for a new one. */
export type InviteView = {
  state: 'valid' | 'expired' | 'used' | 'revoked'
  familyName: string
  memberName: string
  invitedBy: string
}

/** A Member without an Account; `activeUntil` is null while no link of theirs works. */
export type InviteStatus = { memberId: string; activeUntil: string | null }

/** Who is using this device and what they still have to do before the Calendar. */
export type Me = { status: 'loggedOut' } | { status: 'consentNeeded'; email: string } | FamilyNeeded | Ready

/** Somebody whose Account exists, so that it carries their text size. */
export const hasAccount = (me: Me | undefined): me is FamilyNeeded | Ready =>
  me?.status === 'familyNeeded' || me?.status === 'ready'

/** The API answered, but not with a success. */
export class ApiError extends Error {
  readonly status: number
  /** What the answer said, if it was JSON. */
  readonly body: unknown

  constructor(status: number, body?: unknown) {
    super(`The API answered with ${status}`)
    this.status = status
    this.body = body
  }
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(path, init)
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => undefined))
  return response
}

const sendBody = (method: string, path: string, body: object) =>
  send(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
const post = (path: string, body: object = {}) => sendBody('POST', path, body)

export const api = {
  me: async (): Promise<Me> => (await send('/api/me')).json(),
  requestLogin: async (email: string): Promise<{ loginId: string }> =>
    (await post('/api/login', { email })).json(),
  enterCode: (loginId: string, code: string) => post('/api/login/code', { loginId, code }),
  openLink: (token: string) => post('/api/login/link', { token }),
  createAccount: (confirmations: { isAtLeast16: boolean; consentsToHealthData: boolean }) =>
    post('/api/account', confirmations),
  createFamily: (family: { id: string; name: string; memberName: string }) => post('/api/families', family),
  addMember: async (familyId: string, member: { id: string; name: string }): Promise<Person> =>
    (await post(`/api/families/${familyId}/members`, member)).json(),
  renameMember: (familyId: string, { id, name }: { id: string; name: string }) =>
    sendBody('PUT', `/api/families/${familyId}/members/${id}`, { name }),
  /**
   * In the order they start: those that last on a day from `from` to `to`, or with `startingFrom` only those that
   * start on that day or later.
   */
  events: async (query: { from?: string; to?: string; startingFrom?: string; take?: number }): Promise<CalendarEvent[]> => {
    const params = new URLSearchParams(Object.entries(query).map(([name, value]) => [name, String(value)]))
    return (await send(`/api/events?${params}`)).json()
  },
  /** Understands everyday words: "lekarz" finds "Kardiolog, dr Nowak". */
  searchEvents: async (query: string): Promise<Found> =>
    (await send(`/api/events/search?${new URLSearchParams({ q: query })}`)).json(),
  createEvent: (event: CalendarEvent) =>
    post('/api/events', { ...event, concerns: event.concerns.map(({ id }) => id) }),
  inviteStatuses: async (familyId: string): Promise<InviteStatus[]> => (await send(`/api/families/${familyId}/invites`)).json(),
  /** Replaces the link made before, which stops working. */
  createInvite: async (familyId: string, memberId: string): Promise<{ link: string; expiresAt: string }> =>
    (await post(`/api/families/${familyId}/members/${memberId}/invites`)).json(),
  revokeInvite: (familyId: string, memberId: string) =>
    send(`/api/families/${familyId}/members/${memberId}/invites`, { method: 'DELETE' }),
  openInvite: async (token: string): Promise<InviteView> => (await post('/api/invites/open', { token })).json(),
  /** Fails with 409 for somebody already in that Family and 410 for a link that no longer works, with an InviteView. */
  acceptInvite: (token: string) => post('/api/invites/accept', { token }),
  chooseTextSize: (textSize: TextSize) => sendBody('PUT', '/api/account/text-size', { textSize }),
  logOut: () => post('/api/logout'),
}
