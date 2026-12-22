import { useId } from 'react'
import type { Person } from '../api'
import { colorOf, Dot } from '../ui/Person'
import { Icon } from '../ui/Icon'

type Props = {
  members: Person[]
  /** Ids of Members; none means the whole Family. */
  value: string[]
  onChange: (value: string[]) => void
}

export function ConcernsField({ members, value, onChange }: Props) {
  const id = useId()
  return (
    <div className="concerns" role="group" aria-labelledby={id}>
      <p className="soft" id={id}>
        Kogo dotyczy?
      </p>
      <div>
        <button type="button" aria-pressed={value.length === 0} onClick={() => onChange([])}>
          <Icon shape={value.length === 0 ? 'check' : 'people'} />
          Cała rodzina
        </button>
        {members.map((member) => {
          const isChosen = value.includes(member.id)
          return (
            <button
              type="button"
              key={member.id}
              style={colorOf(member)}
              aria-pressed={isChosen}
              onClick={() =>
                onChange(isChosen ? value.filter((other) => other !== member.id) : [...value, member.id])
              }
            >
              {isChosen ? <Icon shape="check" /> : <Dot person={member} />}
              <span>{member.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
