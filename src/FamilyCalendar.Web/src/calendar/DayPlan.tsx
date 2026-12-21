import { useEffect, useRef } from 'react'
import type { CalendarEvent } from '../api'
import { Button } from '../ui/Button'
import { dayTitle, distance, type Day } from './dates'
import { WhenAndWho } from './WhenAndWho'

type Props = {
  day: Day
  today: Day
  /** Undefined while they are not known. */
  events: CalendarEvent[] | undefined
  /** Nobody has added anything to this calendar yet. */
  isNewCalendar: boolean
  /** Brings the plan into view and reads it out, e.g. right after adding an event to it. */
  takeFocus: boolean
  /** Missing when today is already being viewed. */
  onToday: (() => void) | undefined
}

export function DayPlan({ day, today, events, isNewCalendar, takeFocus, onToday }: Props) {
  const section = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!takeFocus) return
    heading.current?.focus({ preventScroll: true })
  }, [takeFocus])

  // Once without the events, which may never load, and once with them; after that the person does the scrolling.
  const isKnown = events !== undefined
  const wasShown = useRef(false)
  useEffect(() => {
    if (!takeFocus || wasShown.current) return
    wasShown.current = isKnown
    section.current?.scrollIntoView({ block: 'nearest' })
  }, [takeFocus, isKnown])

  return (
    <section className="day-plan" ref={section} aria-label="Plan dnia" aria-live="polite">
      <header>
        <h2 ref={heading} tabIndex={-1}>
          {dayTitle(day, today)} <span className="soft">{distance(day, today)}</span>
        </h2>
        {onToday && (
          <Button
            kind="text"
            onClick={() => {
              onToday()
              // The button is about to disappear and would take the focus with it.
              heading.current?.focus({ preventScroll: true })
            }}
          >
            Dziś
          </Button>
        )}
      </header>
      {events && events.length > 0 && (
        <ul>
          {events.map((event) => (
            <li key={event.id} className="event">
              <h3>{event.title}</h3>
              <p className="when">
                <WhenAndWho event={event} today={today} />
              </p>
              {event.place && <p className="soft">{event.place}</p>}
              {event.note && <p className="soft note">{event.note}</p>}
            </li>
          ))}
        </ul>
      )}
      {events?.length === 0 &&
        (isNewCalendar ? (
          <div className="event">
            <h3>Dodajcie pierwsze wydarzenie</h3>
            <p>Wizyta u lekarza, urodziny, zajęcia dzieci. Tu każdy z rodziny sprawdzi, co i kiedy.</p>
          </div>
        ) : (
          <p className="soft">Nic nie zapisano na ten dzień.</p>
        ))}
    </section>
  )
}
