import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { MyFamily } from '../api'
import { LogOutButton } from '../LogOutButton'
import { Button } from '../ui/Button'
import { monthOf, type Day, type Month } from './dates'
import { DayPlan } from './DayPlan'
import { anyEventQuery, laterEventsQuery, monthEventsQuery } from './events'
import { Icon } from './Icon'
import { LaterList } from './LaterList'
import { LoadError } from './LoadError'
import { MonthGrid } from './MonthGrid'

const laterCount = 6
const moreCount = 20

type Props = {
  families: MyFamily[]
  day: Day
  /** The month in the grid, which may be another one than the month of `day`. */
  month: Month
  today: Day
  /** An event has just been added to `day`. */
  justSaved: boolean
  /** Without a month, the grid moves to the month of the day. */
  onView: (day: Day, month?: Month) => void
  onToday: (() => void) | undefined
  onAdd: () => void
  /** Missing for somebody who may not manage the Members. */
  onMembers: (() => void) | undefined
}

export function Calendar({ families, day, month, today, justSaved, onView, onToday, onAdd, onMembers }: Props) {
  const [unfolded, setUnfolded] = useState({ day, count: laterCount })
  const count = unfolded.day === day ? unfolded.count : laterCount

  const grid = useQuery(monthEventsQuery(month))
  const plan = useQuery(monthEventsQuery(monthOf(day)))
  // One more than shown tells whether there is anything to unfold.
  const later = useQuery(laterEventsQuery(day, count + 1))

  const onDay = plan.data?.filter((event) => event.date === day)
  // While a new day loads, the list still holds the events of the previous one.
  const next = later.data?.filter((event) => event.date > day)
  const isLoadingMore = later.isPlaceholderData && count > laterCount
  const anyEvent = useQuery({ ...anyEventQuery, enabled: onDay?.length === 0 && next?.length === 0 })

  return (
    <main className="calendar">
      <MonthGrid
        heading="h1"
        month={month}
        events={grid.data}
        families={families}
        selected={day}
        today={today}
        onMonth={(other) => onView(day, other)}
        onSelect={(other) => onView(other)}
      />
      <LoadError queries={[grid, plan, later]} />
      <DayPlan
        day={day}
        today={today}
        events={anyEvent.isLoading ? undefined : onDay}
        isNewCalendar={anyEvent.data?.length === 0}
        takeFocus={justSaved}
        onToday={onToday}
      />
      {!!next?.length && (
        <LaterList
          events={next.slice(0, count)}
          today={today}
          onOpen={(other) => {
            onView(other)
            window.scrollTo(0, 0)
          }}
          onMore={
            next.length > count || isLoadingMore ? () => setUnfolded({ day, count: count + moreCount }) : undefined
          }
          isLoadingMore={isLoadingMore}
        />
      )}
      <footer>
        <h2>{families.map((family) => family.name).join(', ')}</h2>
        {onMembers && (
          <Button kind="text" onClick={onMembers}>
            Członkowie rodziny
          </Button>
        )}
        <LogOutButton />
      </footer>
      <button type="button" className="add" onClick={onAdd}>
        <Icon shape="plus" />
        Dodaj
      </button>
    </main>
  )
}
