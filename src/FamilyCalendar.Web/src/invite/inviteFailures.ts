import { ApiError, type InviteView } from '../api'

/** What an Invite's link says once it no longer works. */
export type ClosedInviteView = InviteView & { state: Exclude<InviteView['state'], 'valid'> }

export const isClosed = (view: InviteView): view is ClosedInviteView => view.state !== 'valid'

/** Why opening or accepting an Invite failed, when the answer says so. */
export type InviteFailure =
  /** No Invite has this token: the link was cut short or made up. */
  | { kind: 'broken' }
  /** The person is in that Family already, so the Invite stays for whom it was meant. */
  | { kind: 'alreadyMember'; view: InviteView }
  | { kind: 'closed'; view: ClosedInviteView }

export function inviteFailure(error: unknown): InviteFailure | undefined {
  if (!(error instanceof ApiError)) return undefined
  if (error.status === 404) return { kind: 'broken' }
  // Without the InviteView, e.g. from something between the phone and the API, the answer says nothing more.
  if (typeof error.body !== 'object' || error.body === null) return undefined
  switch (error.status) {
    case 409:
      return { kind: 'alreadyMember', view: error.body as InviteView }
    case 410: {
      const view = error.body as InviteView
      // A link that is gone did not work, whatever it says: the server sends "valid" for none, and should it ever, the
      // nearest reason is that somebody else used it first.
      return { kind: 'closed', view: isClosed(view) ? view : { ...view, state: 'used' } }
    }
    default:
      return undefined
  }
}
