import { useQuery } from '@tanstack/react-query'
import { api, ApiError, type InviteView } from '../api'
import { Button } from '../ui/Button'
import { Screen } from '../ui/Screen'

type Props = {
  token: string
  /** The person wants to join; they may still have to log in first. */
  onJoin: () => void
  onLeave: () => void
}

/** What an Invite's link opens: whose it is, before anything happens, or why it no longer works. */
export function InviteScreen({ token, onJoin, onLeave }: Props) {
  const invite = useQuery({ queryKey: ['invite', token], queryFn: () => api.openInvite(token) })

  if (invite.data?.state === 'valid') {
    const { familyName, memberName, invitedBy } = invite.data
    return (
      <Screen key="valid" title={`Zaproszenie do rodziny ${familyName}`}>
        <p>{invitedBy} zaprasza Cię do wspólnego kalendarza rodziny.</p>
        <p>
          Dołączysz jako <strong>{memberName}</strong> i od razu zobaczysz swoje wydarzenia.
        </p>
        <Button onClick={onJoin}>Dołącz</Button>
      </Screen>
    )
  }

  if (invite.data) return <InviteProblem view={invite.data} action="Przejdź do aplikacji" onAction={onLeave} />

  if (invite.error instanceof ApiError && invite.error.status === 404) {
    return <BrokenLink action="Przejdź do aplikacji" onAction={onLeave} />
  }

  if (invite.isError) {
    return (
      <Screen key="offline" title="Nie udało się połączyć">
        <p>Sprawdź, czy telefon ma internet.</p>
        <Button busy={invite.isFetching} onClick={() => invite.refetch()}>
          Spróbuj ponownie
        </Button>
      </Screen>
    )
  }

  return (
    <Screen key="loading" title="Zaproszenie">
      {null}
    </Screen>
  )
}

const problems: Record<Exclude<InviteView['state'], 'valid'>, [title: string, why: string]> = {
  expired: ['To zaproszenie wygasło', 'Zaproszenie działa przez 7 dni.'],
  used: ['To zaproszenie zostało już użyte', 'Zaproszenie działa tylko raz.'],
  revoked: ['To zaproszenie zostało unieważnione', 'Zamiast niego może być już nowe.'],
}

type ActionProps = { action: string; onAction: () => void }

/** Says what happened to the link and who can send a new one. */
export function InviteProblem({ view, action, onAction }: ActionProps & { view: InviteView }) {
  const [title, why] = problems[view.state === 'valid' ? 'used' : view.state]
  return (
    <Screen key={view.state} title={title}>
      <p>{why}</p>
      <p>
        Nowe zaproszenie do rodziny {view.familyName} może Ci wysłać <strong>{view.invitedBy}</strong>.
      </p>
      <Button onClick={onAction}>{action}</Button>
    </Screen>
  )
}

export function BrokenLink({ action, onAction }: ActionProps) {
  return (
    <Screen key="broken" title="Ten link nie działa">
      <p>Może nie skopiował się w całości. Poproś osobę, która go wysłała, o nowe zaproszenie.</p>
      <Button onClick={onAction}>{action}</Button>
    </Screen>
  )
}
