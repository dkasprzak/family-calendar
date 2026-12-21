import { keepPreviousData, queryOptions, type QueryClient } from '@tanstack/react-query'
import { api, type CalendarEvent, type MyFamily, type Person } from '../api'
import { addDays, addMonths, daysTitle, firstDay, lastDay, monthOf, type Day, type Month } from './dates'

const allEvents = ['events']

export const monthEventsQuery = (month: Month) =>
  queryOptions({
    queryKey: [...allEvents, 'month', month],
    queryFn: () => api.events({ from: firstDay(month), to: lastDay(month) }),
  })

/** The nearest events that start after a day; one under way that day is already in its plan. */
export const laterEventsQuery = (day: Day, take: number) =>
  queryOptions({
    queryKey: [...allEvents, 'later', day, take],
    queryFn: () => api.events({ startingFrom: addDays(day, 1), take }),
    placeholderData: keepPreviousData,
  })

/** Empty only when the calendar has never had an event. */
export const anyEventQuery = queryOptions({
  queryKey: [...allEvents, 'any'],
  queryFn: () => api.events({ take: 1 }),
})

/** While a query is being typed on, what it has found so far stays: more letters only narrow it. */
export const searchQuery = (query: string, today: Day) =>
  queryOptions({
    // Midnight moves events from the coming ones to the past.
    queryKey: [...allEvents, 'search', query, today] as const,
    queryFn: () => api.searchEvents(query),
    placeholderData: (found, previous) => {
      const narrowed = previous?.queryKey[2]
      return narrowed && query.startsWith(narrowed) ? found : undefined
    },
  })

const order = (event: CalendarEvent) => event.date + (event.startTime ?? '')

/** Call after the API has saved an event: shows it at once, even if loading the rest again fails. */
export function rememberSavedEvent(client: QueryClient, saved: CalendarEvent) {
  for (let month = monthOf(saved.date); month <= monthOf(lastDayOf(saved)); month = addMonths(month, 1)) {
    client.setQueryData(monthEventsQuery(month).queryKey, (events) =>
      events && [...events.filter(({ id }) => id !== saved.id), saved].sort((a, b) => order(a).localeCompare(order(b))),
    )
  }
  client.setQueryData(anyEventQuery.queryKey, [saved])
  refreshEvents(client)
}

export const refreshEvents = (client: QueryClient) => void client.invalidateQueries({ queryKey: allEvents })

/** Call when somebody logs out: the next person on this device may belong to another Family. */
export const forgetEvents = (client: QueryClient) => client.removeQueries({ queryKey: allEvents })

/** The day an event ends on: for most of them the day it starts on. */
export const lastDayOf = (event: CalendarEvent): Day => event.endDate ?? event.date

/** The event lasts on this day, whether it starts, goes on or ends on it. */
export const isOn = (event: CalendarEvent, day: Day) => event.date <= day && day <= lastDayOf(event)

const hour = (time: string) => time.slice(0, 5).replace(/^0/, '')

/** "8:15", "8:15–9:00" or, for an all-day event, null. */
export const hours = ({ startTime, endTime }: CalendarEvent) =>
  startTime && (endTime ? `${hour(startTime)}–${hour(endTime)}` : hour(startTime))

/** "8:15–9:00", "Cały dzień" or, for an event of several days, all of them: "27 grudnia – 2 stycznia 2027". */
export const when = (event: CalendarEvent, today: Day) =>
  event.endDate ? daysTitle(event.date, event.endDate, today) : (hours(event) ?? 'Cały dzień')

export const wholeFamily = 'cała rodzina'

/** "8:15–9:00, Zosia, Antek"; an event that names nobody concerns the whole Family. */
export const whenAndWhoText = (event: CalendarEvent, today: Day) =>
  [when(event, today), ...(event.concerns.length > 0 ? event.concerns.map(({ name }) => name) : [wholeFamily])].join(', ')

/** Everybody whom any of the events concerns, each person once and always in the same order. */
export function busyPeople(events: CalendarEvent[], families: MyFamily[]): Person[] {
  const everybody = families.flatMap(({ members }) => members)
  const busy = events.flatMap(({ familyId, concerns }) =>
    concerns.length > 0 ? concerns : (families.find(({ id }) => id === familyId)?.members ?? []),
  )
  const isBusy = new Set(busy.map(({ id }) => id))
  // Somebody added on another device a moment ago may be known only from the event.
  const notYetKnown = busy.filter(({ id }, index) =>
    everybody.every((member) => member.id !== id) && busy.findIndex((other) => other.id === id) === index,
  )
  return [...everybody.filter(({ id }) => isBusy.has(id)), ...notYetKnown]
}
