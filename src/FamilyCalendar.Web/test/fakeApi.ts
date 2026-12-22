import { http, HttpResponse } from 'msw/http'
import { setupWorker } from 'msw/browser'
import {
  hasAccount,
  type CalendarEvent,
  type FamilyNeeded,
  type Found,
  type InviteStatus,
  type InviteView,
  type Me,
  type Person,
  type Ready,
  type TextSize,
} from '../src/api'

export const worker = setupWorker()

export const loggedOut: Me = { status: 'loggedOut' }
export const consentNeeded: Me = { status: 'consentNeeded', email: 'krysia@example.com' }
export const familyNeeded: FamilyNeeded = {
  status: 'familyNeeded',
  email: 'krysia@example.com',
  textSize: 'standard',
  families: [],
}
/** In the order the API hands them out. */
const colors = ['raspberry', 'teal', 'rust', 'green', 'violet', 'magenta', 'olive', 'brown'] as const

const person = (name: string, position: number): Person => ({
  id: `m${position + 1}`,
  name,
  color: colors[position % colors.length]!,
})

/** Somebody who sees the Calendar of a Family with these people, themselves first. */
export const familyOf = (...names: [string, ...string[]]): Ready => ({
  status: 'ready',
  email: 'krysia@example.com',
  textSize: 'standard',
  families: [
    {
      id: 'f1',
      name: 'Nowakowie',
      member: { id: 'm1', name: names[0], role: 'owner' },
      members: names.map(person),
    },
  ],
})
export const ready = familyOf('Krysia')

let lastEventId = 0

export const anEvent = (event: Partial<CalendarEvent> & { title: string; date: string }): CalendarEvent => ({
  id: `e${++lastEventId}`,
  familyId: 'f1',
  endDate: null,
  startTime: null,
  endTime: null,
  place: null,
  note: null,
  concerns: [],
  ...event,
})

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
    events: [] as CalendarEvent[],
    /** What each query finds; any other one finds nothing. */
    found: {} as Partial<Record<string, Found>>,
    /** The body of every request to create an Event, failed ones included. */
    eventRequests: [] as Record<string, unknown>[],
    /** The body of every request to choose a text size, failed ones included. */
    textSizeRequests: [] as Record<string, unknown>[],
    /** The body of every request to add a Member, failed ones included. */
    memberRequests: [] as Record<string, unknown>[],
    /** What each Invite's link says; any other token is unknown. Accepting a valid one joins its Family. */
    invites: {} as Partial<Record<string, InviteView>>,
    /** The token of every Invite accepted. */
    acceptedInvites: [] as string[],
    /** The Members of the first Family without an Account, as the Owner is told about them. */
    inviteStatuses: [] as InviteStatus[],
    /** Every link made for a Member, as [memberId, token], failed attempts included. */
    madeInvites: [] as [string, string][],
    /** Replace to make an endpoint fail with this status. */
    failures: {} as Partial<Record<string, number>>,
    /** Saves a new Member, but the app never hears about it. */
    losesMemberAnswers: false,
    /** Set to a promise to keep requests about Events waiting for it. */
    eventsHeldBy: undefined as Promise<void> | undefined,
    /** Set to a promise to keep searches waiting for it. */
    searchesHeldBy: undefined as Promise<void> | undefined,
    /** Set to a promise to keep the next requests to choose a text size waiting for it. */
    textSizesHeldBy: undefined as Promise<void> | undefined,
    set me(value: Me) {
      me = value
    },
  }

  const post = (path: string, handle: (body: Record<string, unknown>) => Response) =>
    http.post(path, async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>
      if (path === '/api/families') state.familyIds.push(body.id)
      if (path === '/api/events') {
        state.eventRequests.push(body)
        await state.eventsHeldBy
      }
      const failure = state.failures[path]
      return failure ? problem(failure) : handle(body)
    })
  const members = () => (me.status === 'ready' ? me.families[0].members : [])
  const setMembers = (changed: Person[]) => {
    if (me.status === 'ready') me = { ...me, families: [{ ...me.families[0], members: changed }] }
  }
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
        textSize: me.status === 'familyNeeded' ? me.textSize : ready.textSize,
        families: [
          {
            id: 'f1',
            name: String(body.name),
            member: { id: 'm1', name: String(body.memberName), role: 'owner' },
            members: [person(String(body.memberName), 0)],
          },
        ],
      }
      return HttpResponse.json({ id: 'f1' }, { status: 201 })
    }),
    http.get('/api/events', async ({ request }) => {
      await state.eventsHeldBy
      const failure = state.failures['GET /api/events'] ?? state.failures['/api/events']
      if (failure) return problem(failure)
      const query = new URL(request.url).searchParams
      const when = (event: CalendarEvent) => event.date + (event.startTime ?? '')
      return HttpResponse.json(
        state.events
          .filter(
            (event) =>
              (event.endDate ?? event.date) >= (query.get('from') ?? '') &&
              event.date >= (query.get('startingFrom') ?? '') &&
              event.date <= (query.get('to') ?? '9999'),
          )
          .sort((a, b) => when(a).localeCompare(when(b)))
          .slice(0, Number(query.get('take') ?? Infinity)),
      )
    }),
    http.get('/api/events/search', async ({ request }) => {
      await state.searchesHeldBy
      const failure = state.failures['/api/events/search']
      if (failure) return problem(failure)
      const query = new URL(request.url).searchParams.get('q') ?? ''
      return HttpResponse.json(state.found[query] ?? { upcoming: [], past: [] })
    }),
    post('/api/events', (body) => {
      const time = (value: unknown) => (value ? `${String(value)}:00` : null)
      const event = {
        ...body,
        startTime: time(body.startTime),
        endTime: time(body.endTime),
        concerns: members().filter(({ id }) => (body.concerns as string[]).includes(id)),
      } as CalendarEvent
      state.events = [...state.events.filter(({ id }) => id !== event.id), event]
      return HttpResponse.json({ id: event.id }, { status: 201 })
    }),
    http.post('/api/families/f1/members', async ({ request }) => {
      const body = (await request.json()) as { id: string; name: string }
      state.memberRequests.push(body)
      const failure = state.failures['/api/families/f1/members']
      if (failure) return problem(failure)
      const existing = members().find(({ id }) => id === body.id)
      const added = { ...(existing ?? person(body.name, members().length)), id: body.id, name: body.name }
      setMembers(existing ? members().map((member) => (member === existing ? added : member)) : [...members(), added])
      if (state.losesMemberAnswers) return problem(500)
      return HttpResponse.json(added, { status: 201 })
    }),
    http.put('/api/families/f1/members/:id', async ({ request, params }) => {
      const failure = state.failures['/api/families/f1/members']
      if (failure) return problem(failure)
      const { name } = (await request.json()) as { name: string }
      const renamed = (member: Person) => (member.id === params.id ? { ...member, name } : member)
      setMembers(members().map(renamed))
      state.events = state.events.map((event) => ({ ...event, concerns: event.concerns.map(renamed) }))
      return noContent()
    }),
    http.put('/api/account/text-size', async ({ request }) => {
      const body = (await request.json()) as { textSize: TextSize }
      state.textSizeRequests.push(body)
      // Decided when the request arrives, so that a test can let one request fail and the next succeed.
      const failure = state.failures['/api/account/text-size']
      await state.textSizesHeldBy
      if (failure) return problem(failure)
      if (hasAccount(me)) me = { ...me, textSize: body.textSize }
      return noContent()
    }),
    post('/api/invites/open', (body) => {
      const invite = state.invites[String(body.token)]
      return invite ? HttpResponse.json(invite) : problem(404)
    }),
    post('/api/invites/accept', (body) => {
      const token = String(body.token)
      const invite = state.invites[token]
      if (!invite) return problem(404)
      if (!hasAccount(me)) return problem(403)
      if (me.families.some(({ name }) => name === invite.familyName)) return HttpResponse.json(invite, { status: 409 })
      if (invite.state !== 'valid') return HttpResponse.json(invite, { status: 410 })
      state.invites[token] = { ...invite, state: 'used' }
      state.acceptedInvites.push(token)
      const joined = {
        id: `f${me.families.length + 1}`,
        name: invite.familyName,
        member: { id: 'm2', name: invite.memberName, role: 'member' as const },
        members: [person(invite.invitedBy, 0), person(invite.memberName, 1)],
      }
      me = { ...me, status: 'ready', families: [...me.families, joined] } as Ready
      return noContent()
    }),
    http.get('/api/families/f1/invites', () => {
      const failure = state.failures['GET /api/families/f1/invites']
      return failure ? problem(failure) : HttpResponse.json(state.inviteStatuses)
    }),
    http.post('/api/families/f1/members/:id/invites', ({ params }) => {
      const memberId = String(params.id)
      const token = `invite-${state.madeInvites.length + 1}`
      state.madeInvites.push([memberId, token])
      const failure = state.failures['POST /api/families/f1/members/:id/invites']
      if (failure) return problem(failure)
      const expiresAt = '2026-12-25T09:00:00Z'
      state.inviteStatuses = state.inviteStatuses.map((i) => (i.memberId === memberId ? { ...i, activeUntil: expiresAt } : i))
      return HttpResponse.json({ link: `${location.origin}/invite#${token}`, expiresAt }, { status: 201 })
    }),
    http.delete('/api/families/f1/members/:id/invites', ({ params }) => {
      const failure = state.failures['DELETE /api/families/f1/members/:id/invites']
      if (failure) return problem(failure)
      state.inviteStatuses = state.inviteStatuses.map((i) => (i.memberId === params.id ? { ...i, activeUntil: null } : i))
      return noContent()
    }),
    post('/api/logout', () => {
      me = loggedOut
      return noContent()
    }),
  )

  return state
}
