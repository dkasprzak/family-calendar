import type { CSSProperties } from 'react'
import type { Person } from '../api'

/** Makes the person's color available to CSS as --person. */
export const colorOf = ({ color }: Person) => ({ '--person': `var(--member-${color})` }) as CSSProperties

export const Dot = ({ person }: { person: Person }) => <span className="dot" style={colorOf(person)} aria-hidden />

/** A color is never alone: outside the grid, every dot stands beside a name. */
export const PersonName = ({ person }: { person: Person }) => (
  <span className="person">
    <Dot person={person} />
    <span>{person.name}</span>
  </span>
)
