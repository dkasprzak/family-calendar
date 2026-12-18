export type MyFamily = {
  id: string
  name: string
  member: { id: string; name: string; role: 'owner' | 'member' }
}

export type LoggedIn = { status: 'familyNeeded' | 'ready'; email: string; families: MyFamily[] }

/** Who is using this device and what they still have to do before the Calendar. */
export type Me = { status: 'loggedOut' } | { status: 'consentNeeded'; email: string } | LoggedIn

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
  logOut: () => post('/api/logout'),
}
