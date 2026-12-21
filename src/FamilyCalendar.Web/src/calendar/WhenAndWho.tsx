import { Fragment } from 'react'
import type { CalendarEvent } from '../api'
import { PersonName } from '../ui/Person'
import type { Day } from './dates'
import { when, wholeFamily } from './events'

/** Reads the same as `whenAndWhoText`, with a dot beside each name. */
export const WhenAndWho = ({ event, today }: { event: CalendarEvent; today: Day }) => (
  <>
    {when(event, today)}, <Who event={event} />
  </>
)

export const Who = ({ event: { concerns } }: { event: CalendarEvent }) =>
  concerns.length === 0
    ? wholeFamily
    : concerns.map((person, index) => (
        <Fragment key={person.id}>
          {index > 0 && ', '}
          <PersonName person={person} />
        </Fragment>
      ))
