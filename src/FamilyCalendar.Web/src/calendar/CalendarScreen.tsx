import { useLayoutEffect, useState } from 'react'
import type { MyFamily } from '../api'
import { AddEventForm } from './AddEventForm'
import { Calendar } from './Calendar'
import { monthOf, type Day, type Month } from './dates'
import { useToday } from './useToday'

/** Switches between the Calendar and the form for a new event, and remembers which day is being viewed. */
export function CalendarScreen({ families }: { families: [MyFamily, ...MyFamily[]] }) {
  const today = useToday()
  // Null follows today, also past midnight.
  const [viewed, setViewed] = useState<{ day: Day; month: Month } | null>(null)
  const { day, month } = viewed ?? { day: today, month: monthOf(today) }
  const isToday = day === today && month === monthOf(today)
  const view = (nextDay: Day, nextMonth = monthOf(nextDay)) =>
    setViewed(nextDay === today && nextMonth === monthOf(today) ? null : { day: nextDay, month: nextMonth })

  const [isAdding, setIsAdding] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  // The form and the calendar are two screens: each starts from its top.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [isAdding])

  if (isAdding) {
    return (
      <AddEventForm
        familyId={families[0].id}
        initialDay={day}
        today={today}
        onCancel={() => setIsAdding(false)}
        onSaved={(savedDay) => {
          view(savedDay)
          setJustSaved(true)
          setIsAdding(false)
        }}
      />
    )
  }

  return (
    <Calendar
      families={families}
      day={day}
      month={month}
      today={today}
      justSaved={justSaved}
      onView={view}
      onToday={isToday ? undefined : () => setViewed(null)}
      onAdd={() => {
        setJustSaved(false)
        setIsAdding(true)
      }}
    />
  )
}
