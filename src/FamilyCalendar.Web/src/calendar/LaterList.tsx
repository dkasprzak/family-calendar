import type { CalendarEvent } from '../api'
import { Button } from '../ui/Button'
import { dayNumber, dayTitle, monthOf, shortMonthName, yearOf, type Day } from './dates'
import { whenAndWhoText } from './events'
import { WhenAndWho } from './WhenAndWho'

type Props = {
  events: CalendarEvent[]
  today: Day
  onOpen: (day: Day) => void
  /** Missing when there is nothing more to show. */
  onMore: (() => void) | undefined
  isLoadingMore: boolean
}

/** "Potem": the next events after the selected day. */
export function LaterList({ events, today, onOpen, onMore, isLoadingMore }: Props) {
  return (
    <section className="later" aria-labelledby="later">
      <h2 id="later">Potem</h2>
      <ul>
        {events.map((event) => (
          <li key={event.id}>
            <button
              type="button"
              aria-label={`${dayTitle(event.date, today)}: ${event.title}. ${whenAndWhoText(event, today)}`}
              onClick={() => onOpen(event.date)}
            >
              <span className="date">
                <span className="number">{dayNumber(event.date)}</span>
                <span>{shortMonthName(monthOf(event.date))}</span>
                {yearOf(event.date) !== yearOf(today) && <span>{yearOf(event.date)}</span>}
              </span>
              <span className="what">
                <span className="title">{event.title}</span>
                <span className="soft">
                  <WhenAndWho event={event} today={today} />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {onMore && (
        <Button kind="text" busy={isLoadingMore} onClick={onMore}>
          Pokaż więcej
        </Button>
      )}
    </section>
  )
}
