import { Fragment } from 'react'
import type { CalendarEvent } from '../api'
import { PersonName } from '../ui/Person'
import { hoursOrAllDay, wholeFamily } from './events'

/** Reads the same as `whenAndWhoText`, with a dot beside each name. */
export const WhenAndWho = ({ event }: { event: CalendarEvent }) => (
  <>
    {hoursOrAllDay(event)}
    {event.concerns.length === 0 && `, ${wholeFamily}`}
    {event.concerns.map((person) => (
      <Fragment key={person.id}>
        {', '}
        <PersonName person={person} />
      </Fragment>
    ))}
  </>
)
