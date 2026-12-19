import { keepPreviousData, queryOptions, type QueryClient } from '@tanstack/react-query'
import { api, type CalendarEvent } from '../api'
import { addDays, firstDay, lastDay, monthOf, type Day, type Month } from './dates'

const allEvents = ['events']

export const monthEventsQuery = (month: Month) =>
  queryOptions({
    queryKey: [...allEvents, 'month', month],
    queryFn: () => api.events({ from: firstDay(month), to: lastDay(month) }),
  })

/** The nearest events after a day. */
export const laterEventsQuery = (day: Day, take: number) =>
  queryOptions({
    queryKey: [...allEvents, 'later', day, take],
    queryFn: () => api.events({ from: addDays(day, 1), take }),
    placeholderData: keepPreviousData,
  })

/** Empty only when the calendar has never had an event. */
export const anyEventQuery = queryOptions({
  queryKey: [...allEvents, 'any'],
  queryFn: () => api.events({ take: 1 }),
})

const order = (event: CalendarEvent) => event.date + (event.startTime ?? '')

/** Call after the API has saved an event: shows it at once, even if loading the rest again fails. */
export function rememberSavedEvent(client: QueryClient, saved: CalendarEvent) {
  client.setQueryData(monthEventsQuery(monthOf(saved.date)).queryKey, (events) =>
    events && [...events.filter(({ id }) => id !== saved.id), saved].sort((a, b) => order(a).localeCompare(order(b))),
  )
  client.setQueryData(anyEventQuery.queryKey, [saved])
  void client.invalidateQueries({ queryKey: allEvents })
}

/** Call when somebody logs out: the next person on this device may belong to another Family. */
export const forgetEvents = (client: QueryClient) => client.removeQueries({ queryKey: allEvents })

const hour = (time: string) => time.slice(0, 5).replace(/^0/, '')

/** "8:15", "8:15–9:00" or, for an all-day event, null. */
export const hours = ({ startTime, endTime }: CalendarEvent) =>
  startTime && (endTime ? `${hour(startTime)}–${hour(endTime)}` : hour(startTime))

/** "8:15–9:00, cała rodzina"; an event that names nobody concerns the whole Family. */
export const whenAndWho = (event: CalendarEvent) => `${hours(event) ?? 'Cały dzień'}, cała rodzina`
