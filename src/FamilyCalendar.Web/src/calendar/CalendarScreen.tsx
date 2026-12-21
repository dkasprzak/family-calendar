import { useLayoutEffect, useState } from 'react'
import type { MyFamily, TextSize } from '../api'
import { MembersScreen } from '../MembersScreen'
import { SettingsScreen } from '../SettingsScreen'
import { AddEventForm } from './AddEventForm'
import { Calendar } from './Calendar'
import { monthOf, type Day, type Month } from './dates'
import { useToday } from './useToday'

/** Switches between the Calendar, the form for a new event, the settings and the Members, and remembers which day is being viewed. */
type Props = { families: [MyFamily, ...MyFamily[]]; email: string; textSize: TextSize }

export function CalendarScreen({ families, email, textSize }: Props) {
  const today = useToday()
  // Null follows today, also past midnight.
  const [viewed, setViewed] = useState<{ day: Day; month: Month } | null>(null)
  const { day, month } = viewed ?? { day: today, month: monthOf(today) }
  const isToday = day === today && month === monthOf(today)
  const view = (nextDay: Day, nextMonth = monthOf(nextDay)) =>
    setViewed(nextDay === today && nextMonth === monthOf(today) ? null : { day: nextDay, month: nextMonth })

  const [screen, setScreen] = useState<'calendar' | 'newEvent' | 'settings' | 'members'>('calendar')
  const [justSaved, setJustSaved] = useState(false)
  // Each screen starts from its top.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])

  const [family] = families
  if (screen === 'members') return <MembersScreen family={family} onBack={() => setScreen('settings')} />
  if (screen === 'settings') {
    return (
      <SettingsScreen
        family={family}
        email={email}
        textSize={textSize}
        onBack={() => setScreen('calendar')}
        onMembers={family.member.role === 'owner' ? () => setScreen('members') : undefined}
      />
    )
  }

  if (screen === 'newEvent') {
    return (
      <AddEventForm
        family={family}
        initialDay={day}
        today={today}
        onCancel={() => setScreen('calendar')}
        onSaved={(savedDay) => {
          view(savedDay)
          setJustSaved(true)
          setScreen('calendar')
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
        setScreen('newEvent')
      }}
      onSettings={() => {
        setJustSaved(false)
        setScreen('settings')
      }}
    />
  )
}
