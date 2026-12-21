import { useQuery } from '@tanstack/react-query'
import type { CalendarEvent } from '../api'
import { dateTitle, distance, weekdayTitle, type Day } from './dates'
import { isOn, lastDayOf, searchQuery, when } from './events'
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
  const result = (event: CalendarEvent) => <Result key={event.id} event={event} today={today} onOpen={onOpen} />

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
        <ul>{found.upcoming.map(result)}</ul>
      )}
      {!!found?.past.length && (
        <>
          <h2 id="past">Minione</h2>
          <ul aria-labelledby="past">{found.past.map(result)}</ul>
        </>
      )}
    </section>
  )
}

function Result({ event, today, onOpen }: { event: CalendarEvent; today: Day; onOpen: (day: Day) => void }) {
  const isUnderWay = event.date < today && isOn(event, today)
  return (
    <li>
      {/* One under way is in today's plan, which says more than its first day. */}
      <button type="button" className="event" onClick={() => onOpen(isUnderWay ? today : event.date)}>
        <span className="answer">
          {event.endDate ? when(event, today) : `${dateTitle(event.date, today)}, ${when(event, today).toLowerCase()}`}
        </span>
        <span>
          {isUnderWay
            ? `Trwa, koniec ${distance(lastDayOf(event), today)}`
            : `${weekdayTitle(event.date)}, ${distance(event.date, today)}`}
        </span>
        <span className="title">{event.title}</span>
        <span className="when">
          <Who event={event} />
        </span>
        {event.place && <span className="soft">{event.place}</span>}
        {event.note && <span className="soft note">{event.note}</span>}
      </button>
    </li>
  )
}
