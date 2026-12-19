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

/** Call after adding or changing an event on `day`; waits until that day can be shown. */
export async function refreshEvents(client: QueryClient, day: Day) {
  await client.invalidateQueries({ queryKey: allEvents, refetchType: 'none' })
  await client.prefetchQuery(monthEventsQuery(monthOf(day)))
}

const hour = (time: string) => time.slice(0, 5).replace(/^0/, '')

/** "8:15", "8:15–9:00" or, for an all-day event, null. */
export const hours = ({ startTime, endTime }: CalendarEvent) =>
  startTime && (endTime ? `${hour(startTime)}–${hour(endTime)}` : hour(startTime))
