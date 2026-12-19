import type { CalendarEvent } from '../api'
import { Button } from '../ui/Button'
import { dayNumber, dayTitle, monthOf, shortMonthName, yearOf, type Day } from './dates'
import { hours } from './events'

type Props = {
  events: CalendarEvent[]
  today: Day
  onOpen: (day: Day) => void
  /** Missing when there is nothing more to show. */
  onMore: (() => void) | undefined
}

/** "Potem": the next events after the selected day. */
export function LaterList({ events, today, onOpen, onMore }: Props) {
  return (
    <section className="later" aria-labelledby="later">
      <h2 id="later">Potem</h2>
      <ul>
        {events.map((event) => {
          const when = hours(event) ?? 'Cały dzień'
          return (
            <li key={event.id}>
              <button
                type="button"
                aria-label={`${dayTitle(event.date, today)}: ${event.title}. ${when}, cała rodzina`}
                onClick={() => onOpen(event.date)}
              >
                <span className="date">
                  <span className="number">{dayNumber(event.date)}</span>
                  <span>{shortMonthName(monthOf(event.date))}</span>
                  {yearOf(event.date) !== yearOf(today) && <span>{yearOf(event.date)}</span>}
                </span>
                <span className="what">
                  <span className="title">{event.title}</span>
                  <span className="soft">{when}, cała rodzina</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {onMore && (
        <Button kind="text" onClick={onMore}>
          Pokaż więcej
        </Button>
      )}
    </section>
  )
}
