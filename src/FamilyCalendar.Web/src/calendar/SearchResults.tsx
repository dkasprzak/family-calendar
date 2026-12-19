import { useQuery } from '@tanstack/react-query'
import type { CalendarEvent } from '../api'
import { dateTitle, distance, weekdayTitle, type Day } from './dates'
import { hoursOrAllDay, searchQuery } from './events'
import { LoadError } from './LoadError'
import { Who } from './WhenAndWho'

type Props = {
  query: string
  today: Day
  onOpen: (day: Day) => void
}

const plural = new Intl.PluralRules('pl-PL')
const eventForms: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'wydarzenie', few: 'wydarzenia' }
const eventCount = (count: number) => `${count} ${eventForms[plural.select(count)] ?? 'wydarzeń'}`

/** Answers "when" first: what is coming, then what has already been. */
export function SearchResults({ query, today, onOpen }: Props) {
  const search = useQuery(searchQuery(query, today))
  // Without a connection the answer to an earlier query would stay for good.
  const found = search.isPlaceholderData && search.isPaused ? undefined : search.data
  const count = found && found.upcoming.length + found.past.length

  return (
    <section className="results" aria-label="Wyniki wyszukiwania">
      <header aria-live="polite">
        {count === undefined && search.isFetching && <h1>Szukam…</h1>}
        {count === 0 && (
          <>
            <h1>Nie ma takiego wydarzenia</h1>
            <p>Spróbuj krótszego słowa, imienia albo nazwy miesiąca.</p>
          </>
        )}
        {!!count && <h1>{eventCount(count)}</h1>}
      </header>
      <LoadError queries={[search]} />
      {!!found?.upcoming.length && (
        <ul>
          {found.upcoming.map((event) => (
            <Result key={event.id} event={event} today={today} onOpen={onOpen} />
          ))}
        </ul>
      )}
      {!!found?.past.length && (
        <>
          <h2 id="past">Minione</h2>
          <ul aria-labelledby="past">
            {found.past.map((event) => (
              <Result key={event.id} event={event} today={today} onOpen={onOpen} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function Result({ event, today, onOpen }: { event: CalendarEvent; today: Day; onOpen: (day: Day) => void }) {
  return (
    <li>
      <button type="button" className="event" onClick={() => onOpen(event.date)}>
        <span className="answer">
          {dateTitle(event.date, today)}, {hoursOrAllDay(event).toLowerCase()}
        </span>
        <span>
          {weekdayTitle(event.date)}, {distance(event.date, today)}
        </span>
        <span className="title">{event.title}</span>
        <span>
          <Who event={event} />
        </span>
        {event.place && <span className="soft">{event.place}</span>}
        {event.note && <span className="soft note">{event.note}</span>}
      </button>
    </li>
  )
}
