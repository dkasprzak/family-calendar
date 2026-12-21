import { useState, type ReactNode } from 'react'
import type { Invitable, Person } from '../api'
import { dateTitle, dayInWarsaw } from '../calendar/dates'
import { useToday } from '../calendar/useToday'
import { explain } from '../messages'
import { Button } from '../ui/Button'
import type { MenuItem } from '../ui/Menu'
import { Cells, TextCell } from '../ui/Cells'
import { FormError } from '../ui/Form'
import { useCreateInvite, useRevokeInvite } from './invites'

type Props = {
  familyId: string
  familyName: string
  member: Person
  /** Present for somebody without an Account. */
  invitable: Invitable | undefined
}

/**
 * Lets an Owner invite somebody who has no Account yet, and take a link back: the actions for the person's menu, and
 * what stands under their name.
 */
export function useMemberInvite({ familyId, familyName, member, invitable }: Props): {
  actions: MenuItem[]
  status: ReactNode
} {
  const today = useToday()
  const create = useCreateInvite(familyId)
  const revoke = useRevokeInvite(familyId)
  // The token is never shown again, so the link stays here until the Owner is done with it.
  const [link, setLink] = useState<string | null>(null)
  if (!invitable) return { actions: [], status: null }

  const { activeUntil } = invitable
  const make: MenuItem = {
    label: activeUntil ? 'Nowy link' : 'Zaproś',
    icon: activeUntil ? 'link' : 'send',
    onSelect: () => {
      revoke.reset()
      create.mutate(member.id, { onSuccess: (made) => setLink(made.link) })
    },
  }
  const takeBack: MenuItem = {
    label: 'Unieważnij zaproszenie',
    icon: 'ban',
    isDestructive: true,
    onSelect: () => {
      create.reset()
      revoke.mutate(member.id)
    },
  }
  const failure = create.error ?? revoke.error
  const line = create.isPending || revoke.isPending
    ? 'Chwileczkę…'
    : activeUntil
      ? `Zaproszenie ważne do ${dateTitle(dayInWarsaw(new Date(activeUntil)), today)}.`
      : 'Nie korzysta jeszcze z aplikacji.'

  return {
    actions: activeUntil ? [make, takeBack] : [make],
    status: link ? (
      <InviteLink link={link} familyName={familyName} member={member} onDone={() => setLink(null)} />
    ) : (
      <div className="invite">
        <p className="soft">{line}</p>
        {failure && <FormError>{explain(failure)}</FormError>}
      </div>
    ),
  }
}

type LinkProps = { link: string; familyName: string; member: Person; onDone: () => void }

/** The link to send by any messenger: shared from the phone where it can, copied anywhere. */
function InviteLink({ link, familyName, member, onDone }: LinkProps) {
  const [copied, setCopied] = useState<boolean | null>(null)
  const canShare = typeof navigator.share === 'function'

  const share = () =>
    navigator
      .share({ title: 'Kalendarz rodzinny', text: `Dołącz do kalendarza rodziny ${familyName}.`, url: link })
      // Closing the phone's share sheet is no failure.
      .catch(() => {})
  const copy = () =>
    navigator.clipboard.writeText(link).then(
      () => setCopied(true),
      () => setCopied(false),
    )

  return (
    <div className="invite">
      <p className="soft">Wyślij link w wiadomości, np. SMS-em. Działa 7 dni i tylko raz.</p>
      <Cells>
        <TextCell
          label={`Link dla: ${member.name}`}
          readOnly
          autoFocus
          value={link}
          onFocus={(event) => event.target.select()}
          onChange={() => {}}
        />
      </Cells>
      <div className="form-actions">
        {canShare && <Button onClick={share}>Udostępnij</Button>}
        <Button kind={canShare ? 'text' : 'filled'} onClick={copy}>
          Kopiuj link
        </Button>
        <Button kind="text" onClick={onDone}>
          Gotowe
        </Button>
      </div>
      <p role="status" className={copied === false ? 'error' : 'soft'}>
        {copied === true && 'Skopiowano.'}
        {copied === false && 'Nie udało się skopiować. Przytrzymaj link i skopiuj go ręcznie.'}
      </p>
    </div>
  )
}
