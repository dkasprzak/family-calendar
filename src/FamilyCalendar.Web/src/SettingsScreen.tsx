import { useEffect, useRef } from 'react'
import type { MyFamily, TextSize } from './api'
import { Icon } from './calendar/Icon'
import { LogOutButton } from './LogOutButton'
import { textSizes, useChooseTextSize } from './textSize'
import { Button } from './ui/Button'
import { FormError } from './ui/Form'
import { PersonName } from './ui/Person'

type Props = {
  family: MyFamily
  email: string
  textSize: TextSize
  onBack: () => void
  /** Missing for somebody who may not manage the Members. */
  onMembers: (() => void) | undefined
}

/** Everything that is not the Calendar itself, on one screen in sections. */
export function SettingsScreen({ family, email, textSize, onBack, onMembers }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])

  return (
    <main className="calendar settings">
      <div className="form-bar">
        <Button kind="text" onClick={onBack}>
          <Icon shape="back" />
          Wróć
        </Button>
      </div>
      <h1 ref={heading} tabIndex={-1}>
        Ustawienia
      </h1>
      <section aria-labelledby="settings-family">
        <h2 id="settings-family">Rodzina: {family.name}</h2>
        <ul aria-labelledby="settings-family" className="people">
          {family.members.map((person) => (
            <li key={person.id}>
              <PersonName person={person} />
            </li>
          ))}
        </ul>
        {onMembers && (
          <Button kind="text" onClick={onMembers}>
            Zmień członków rodziny
          </Button>
        )}
      </section>
      <TextSizeChoice textSize={textSize} />
      <section aria-labelledby="settings-account">
        <div className="section-head">
          <h2 id="settings-account">Konto</h2>
          <LogOutButton />
        </div>
        <p className="soft">{email}</p>
      </section>
    </main>
  )
}

/** Takes effect at once, so that the person sees the new size before leaving. */
function TextSizeChoice({ textSize }: { textSize: TextSize }) {
  const { choose, error } = useChooseTextSize()
  return (
    <section aria-labelledby="settings-text-size">
      <h2 id="settings-text-size">Rozmiar tekstu</h2>
      <div className="choice" role="radiogroup" aria-labelledby="settings-text-size">
        {textSizes.map(([value, name]) => (
          <label key={value}>
            <input
              type="radio"
              name="text-size"
              value={value}
              checked={value === textSize}
              onChange={() => choose(value, textSize)}
            />
            {name}
          </label>
        ))}
      </div>
      {error && <FormError>Nie udało się zmienić rozmiaru tekstu. Sprawdź internet i spróbuj ponownie.</FormError>}
    </section>
  )
}
