import { useRef, useState, type TouchEvent } from 'react'
import type { CalendarEvent, MyFamily, Person } from '../api'
import { Dot } from '../ui/Person'
import {
  addMonths,
  dayName,
  dayNumber,
  daysOf,
  daysSinceMonday,
  firstDay,
  monthName,
  monthOf,
  monthTitle,
  shortMonthName,
  type Day,
  type Month,
} from './dates'
import { busyPeople, hours } from './events'
import { Icon } from './Icon'

type Props = {
  month: Month
  /** Undefined while they are not known. */
  events: CalendarEvent[] | undefined
  families: MyFamily[]
  selected: Day
  today: Day
  heading: 'h1' | 'h2'
  /** For choosing the day of a new event: past days and months are out of reach. */
  futureOnly?: boolean
  onMonth: (month: Month) => void
  onSelect: (day: Day) => void
}

const weekdays = ['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd']
const minSwipe = 60
const maxDots = 4

export function MonthGrid({
  month,
  events,
  families,
  selected,
  today,
  heading: Heading,
  futureOnly,
  onMonth,
  onSelect,
}: Props) {
  const [shown, setShown] = useState({ month, slide: '' })
  if (shown.month !== month) setShown({ month, slide: month > shown.month ? 'slide-next' : 'slide-previous' })

  const previous = addMonths(month, -1)
  const next = addMonths(month, 1)
  const hasPrevious = !futureOnly || month > monthOf(today)

  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const startSwipe = ({ touches }: TouchEvent) => {
    const finger = touches[0]
    swipeStart.current = finger && touches.length === 1 ? { x: finger.clientX, y: finger.clientY } : null
  }
  const endSwipe = ({ changedTouches }: TouchEvent) => {
    const finger = changedTouches[0]
    const start = swipeStart.current
    swipeStart.current = null
    if (!start || !finger) return
    const dx = finger.clientX - start.x
    const dy = finger.clientY - start.y
    if (Math.abs(dx) < minSwipe || Math.abs(dx) < Math.abs(dy) * 1.5) return
    if (dx < 0) onMonth(next)
    else if (hasPrevious) onMonth(previous)
  }

  return (
    <div className="month" onTouchStart={startSwipe} onTouchEnd={endSwipe}>
      <header>
        <Heading aria-live="polite">{monthTitle(month)}</Heading>
        {hasPrevious && (
          <button type="button" aria-label={`Poprzedni miesiąc: ${monthName(previous)}`} onClick={() => onMonth(previous)}>
            <Icon shape="previous" />
            {shortMonthName(previous)}
          </button>
        )}
        <button type="button" aria-label={`Następny miesiąc: ${monthName(next)}`} onClick={() => onMonth(next)}>
          {shortMonthName(next)}
          <Icon shape="next" />
        </button>
      </header>
      <div className="weekdays" aria-hidden>
        {weekdays.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div key={month} className={`days ${shown.slide}`}>
        {daysOf(month).map((day) => {
          const onDay = events?.filter((event) => event.date === day)
          return (
            <button
              type="button"
              key={day}
              className={day < today ? 'past' : undefined}
              style={day === firstDay(month) ? { gridColumnStart: daysSinceMonday(day) + 1 } : undefined}
              disabled={futureOnly && day < today}
              aria-current={day === today ? 'date' : undefined}
              aria-pressed={day === selected}
              aria-label={describe(day, onDay)}
              onClick={() => onSelect(day)}
            >
              <span className="number">{dayNumber(day)}</span>
              {onDay && <Dots people={busyPeople(onDay, families)} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Who is busy, at a glance; their names are one tap away, in the day plan. */
function Dots({ people }: { people: Person[] }) {
  const rest = people.length - maxDots
  return (
    <span className="dots" aria-hidden>
      {people.slice(0, maxDots).map((person) => (
        <Dot key={person.id} person={person} />
      ))}
      {rest > 0 && <span className="rest">+{rest}</span>}
    </span>
  )
}

/** What a screen reader says: "wtorek, 22 grudnia: Imieniny, 17:00 Basen". */
function describe(day: Day, events: CalendarEvent[] | undefined) {
  if (!events) return dayName(day)
  const titles = events.map((event) => [hours(event), event.title].filter(Boolean).join(' '))
  return `${dayName(day)}: ${titles.join(', ') || 'nic nie zapisano'}`
}
