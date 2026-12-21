import { useState } from 'react'
import type { Person } from '../api'
import { dateTitle, dayInWarsaw } from '../calendar/dates'
import { useToday } from '../calendar/useToday'
import { explain } from '../messages'
import { Button } from '../ui/Button'
import { Cells, TextCell } from '../ui/Cells'
import { FormError } from '../ui/Form'
import { useCreateInvite, useRevokeInvite } from './invites'

type Props = {
  familyId: string
  familyName: string
  member: Person
  /** When the link that works now stops working; null while there is none. */
  activeUntil: string | null
}

/** Lets an Owner invite somebody who has no Account yet, and take a link back. */
export function MemberInvite({ familyId, familyName, member, activeUntil }: Props) {
  const today = useToday()
  const create = useCreateInvite(familyId)
  const revoke = useRevokeInvite(familyId)
  // The token is never shown again, so the link stays here until the Owner is done with it.
  const [link, setLink] = useState<string | null>(null)
  const failure = create.error ?? revoke.error

  if (link) return <InviteLink link={link} familyName={familyName} member={member} onDone={() => setLink(null)} />

  const make = () => {
    revoke.reset()
    create.mutate(member.id, { onSuccess: (made) => setLink(made.link) })
  }

  return (
    <div className="invite">
      <p className="soft">
        {activeUntil
          ? `Zaproszenie ważne do ${dateTitle(dayInWarsaw(new Date(activeUntil)), today)}.`
          : 'Nie korzysta jeszcze z aplikacji.'}
      </p>
      <div className="form-actions">
        <Button
          kind="text"
          busy={create.isPending}
          aria-label={`${activeUntil ? 'Nowy link' : 'Zaproś'}: ${member.name}`}
          onClick={make}
        >
          {activeUntil ? 'Nowy link' : 'Zaproś'}
        </Button>
        {activeUntil && (
          <Button
            kind="text"
            busy={revoke.isPending}
            aria-label={`Unieważnij zaproszenie: ${member.name}`}
            onClick={() => {
              create.reset()
              revoke.mutate(member.id)
            }}
          >
            Unieważnij
          </Button>
        )}
      </div>
      {failure && <FormError>{explain(failure)}</FormError>}
    </div>
  )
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
