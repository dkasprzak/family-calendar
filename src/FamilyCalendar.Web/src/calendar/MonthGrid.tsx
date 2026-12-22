import { useMemo, useRef, useState, type TouchEvent } from 'react'
import type { CalendarEvent, MyFamily, Person } from '../api'
import { colorOf, Dot } from '../ui/Person'
import {
  addMonths,
  dayName,
  dayNumber,
  daysTitle,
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
import { busyPeople, hours, isOn, lastDayOf } from './events'
import { Icon } from '../ui/Icon'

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
/** More bars would not fit under a date; a Multi-day Event beyond them shows the dots of its people instead. */
const maxBars = 2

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
  const lanes = useMemo(() => lanesOf(events ?? []), [events])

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
          const onDay = events?.filter((event) => isOn(event, day))
          const barsOnDay = onDay?.filter((event) => lanes.has(event.id))
          const dotted = onDay?.filter((event) => !lanes.has(event.id))
          return (
            <button
              type="button"
              key={day}
              className={day < today ? 'past' : undefined}
              style={day === firstDay(month) ? { gridColumnStart: daysSinceMonday(day) + 1 } : undefined}
              disabled={futureOnly && day < today}
              aria-current={day === today ? 'date' : undefined}
              aria-pressed={day === selected}
              aria-label={describe(day, onDay, today)}
              onClick={() => onSelect(day)}
            >
              <span className="number">{dayNumber(day)}</span>
              {dotted && <Dots people={busyPeople(dotted, families)} />}
              {!!barsOnDay?.length && <Bars day={day} multiDayEvents={barsOnDay} lanes={lanes} />}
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

/**
 * Gives each Multi-day Event the lowest of the bars under a date that is free on all of its days, so that a bar
 * keeps its height from its first day to its last. Only those that fit get one.
 */
function lanesOf(events: CalendarEvent[]): Map<string, number> {
  const multiDayEvents = events
    .filter((event) => event.endDate)
    // The longer one first, so that it lies at the bottom.
    .sort((a, b) => a.date.localeCompare(b.date) || lastDayOf(b).localeCompare(lastDayOf(a)))
  /** The last day taken in each lane. */
  const taken: Day[] = []
  const lanes = new Map<string, number>()
  for (const multiDayEvent of multiDayEvents) {
    const free = taken.findIndex((last) => last < multiDayEvent.date)
    const lane = free === -1 ? taken.length : free
    if (lane >= maxBars) continue
    taken[lane] = lastDayOf(multiDayEvent)
    lanes.set(multiDayEvent.id, lane)
  }
  return lanes
}

/**
 * The pieces of bars on one day, the lowest lane first. Pieces of neighbouring days meet, so that each event is one bar;
 * a rounded end is where the event really starts or ends, and a flat one where the week or the month cuts it.
 * The color is that of the one person whom the event concerns; with more people, or the whole family, it is neutral.
 */
function Bars({ day, multiDayEvents, lanes }: { day: Day; multiDayEvents: CalendarEvent[]; lanes: Map<string, number> }) {
  const inLanes = Array.from({ length: Math.max(...multiDayEvents.map(({ id }) => lanes.get(id)!)) + 1 }, (_, lane) =>
    multiDayEvents.find(({ id }) => lanes.get(id) === lane),
  )
  return (
    <span className="bars" aria-hidden>
      {inLanes.map((multiDayEvent, lane) =>
        multiDayEvent ? (
          <span
            key={multiDayEvent.id}
            className={['bar', multiDayEvent.date === day && 'starts', lastDayOf(multiDayEvent) === day && 'ends']
              .filter(Boolean)
              .join(' ')}
            style={multiDayEvent.concerns.length === 1 ? colorOf(multiDayEvent.concerns[0]!) : undefined}
          />
        ) : (
          <span key={`free-${lane}`} className="lane" />
        ),
      )}
    </span>
  )
}

/** What a screen reader says: "wtorek, 22 grudnia: Wyjazd (21–23 grudnia), Imieniny, 17:00 Basen". */
function describe(day: Day, events: CalendarEvent[] | undefined, today: Day) {
  if (!events) return dayName(day)
  const titles = events.map((event) =>
    event.endDate
      ? `${event.title} (${daysTitle(event.date, event.endDate, today)})`
      : [hours(event), event.title].filter(Boolean).join(' '),
  )
  return `${dayName(day)}: ${titles.join(', ') || 'nic nie zapisano'}`
}
