import { useEffect, useRef, useState } from 'react'
import type { MyFamily, Person } from './api'
import { Icon } from './calendar/Icon'
import { useAddMember, useRenameMember } from './members'
import { explain } from './messages'
import { newId } from './newId'
import { Button } from './ui/Button'
import { Cells, TextCell } from './ui/Cells'
import { Form, FormError } from './ui/Form'
import { PersonName } from './ui/Person'

/** Where an Owner says who is in the Family, also people who will never log in. */
export function MembersScreen({ family, onBack }: { family: MyFamily; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])

  return (
    <main className="calendar members">
      <div className="form-bar">
        <Button kind="text" onClick={onBack}>
          <Icon shape="back" />
          Wróć
        </Button>
      </div>
      <h1 id="members" ref={heading} tabIndex={-1}>
        Członkowie rodziny
      </h1>
      <ul aria-labelledby="members" aria-live="polite">
        {family.members.map((member) => (
          <MemberRow key={member.id} familyId={family.id} member={member} />
        ))}
      </ul>
      <section aria-labelledby="new-member">
        <h2 id="new-member">Nowa osoba</h2>
        <p className="soft">Dodaj też kogoś bez telefonu, np. dziecko. Wydarzenia będą mogły go dotyczyć.</p>
        <NewMember family={family} />
      </section>
    </main>
  )
}

function MemberRow({ familyId, member }: { familyId: string; member: Person }) {
  const rename = useRenameMember(familyId)
  const [isEditing, setIsEditing] = useState(false)
  const [name, setName] = useState('')
  const change = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)
  // The focus goes back to the button it came from, once that button is there again.
  useEffect(() => {
    if (!isEditing && wasEditing.current) change.current?.focus()
    wasEditing.current = isEditing
  }, [isEditing])
  const close = () => {
    setIsEditing(false)
    rename.reset()
  }

  if (isEditing) {
    return (
      <li>
        <NameForm
          label="Imię"
          name={name}
          onName={setName}
          submitLabel="Zapisz"
          busy={rename.isPending}
          failure={rename.error}
          onSubmit={(newName) => rename.mutate({ ...member, name: newName }, { onSuccess: close })}
          onCancel={close}
        />
      </li>
    )
  }

  return (
    <li className="member">
      <PersonName person={member} />
      <Button
        kind="text"
        ref={change}
        aria-label={`Zmień imię: ${member.name}`}
        onClick={() => {
          setName(member.name)
          setIsEditing(true)
        }}
      >
        Zmień imię
      </Button>
    </li>
  )
}

function NewMember({ family }: { family: MyFamily }) {
  const add = useAddMember(family.id)
  // The same id in every attempt: the first one may have worked even though its answer got lost.
  const [id, setId] = useState(newId)
  const [name, setName] = useState('')
  // Once that person is in the Family, whichever way we learned it, the form is for somebody else.
  const saved = family.members.find((member) => member.id === id)
  if (saved) {
    setId(newId())
    if (name.trim() === saved.name) setName('')
  }

  return (
    <NameForm
      label="Imię nowej osoby"
      name={name}
      onName={setName}
      submitLabel="Dodaj osobę"
      busy={add.isPending}
      failure={add.variables?.id === id ? add.error : null}
      onSubmit={(newName) => add.mutate({ id, name: newName })}
    />
  )
}

type NameFormProps = {
  label: string
  name: string
  onName: (name: string) => void
  submitLabel: string
  busy: boolean
  failure: Error | null
  onSubmit: (name: string) => void
  /** Present when the form replaces something, which then comes back. */
  onCancel?: () => void
}

function NameForm({ label, name, onName, submitLabel, busy, failure, onSubmit, onCancel }: NameFormProps) {
  const [errors, setErrors] = useState<{ name?: string }>({})

  const submit = () => {
    const trimmed = name.trim()
    setErrors(trimmed ? {} : { name: 'Wpisz imię.' })
    if (trimmed) onSubmit(trimmed)
  }

  return (
    <Form errors={errors} busy={busy} onSubmit={submit}>
      <Cells>
        <TextCell
          label={label}
          autoComplete="off"
          autoFocus={onCancel !== undefined}
          maxLength={40}
          value={name}
          error={name.trim() ? undefined : errors.name}
          onChange={onName}
        />
      </Cells>
      {failure && <FormError>{explain(failure)}</FormError>}
      <div className="form-actions">
        <Button type="submit" busy={busy}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button kind="text" onClick={onCancel}>
            Anuluj
          </Button>
        )}
      </div>
    </Form>
  )
}
