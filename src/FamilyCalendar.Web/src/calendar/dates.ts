/** A day as "2026-12-18" or a month as "2026-12". Both sort and compare as plain text. */
export type Day = string
export type Month = string

// Days have no time zone here: noon in UTC only carries them through Date and Intl.
const at = (day: Day) => new Date(`${day}T12:00:00Z`)
const toDay = (date: Date): Day => date.toISOString().slice(0, 10)
const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('pl-PL', { ...options, timeZone: 'UTC' })
  return (day: Day) => formatter.format(at(day))
}

const weekday = format({ weekday: 'long' })
const dayAndMonth = format({ day: 'numeric', month: 'long' })
const monthAlone = format({ month: 'long' })

const warsaw = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Warsaw',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** The day a moment falls on for the family, wherever the phone is. */
export function dayInWarsaw(moment: Date): Day {
  const parts = Object.fromEntries(warsaw.formatToParts(moment).map(({ type, value }) => [type, value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

export const todayInWarsaw = (): Day => dayInWarsaw(new Date())

export const monthOf = (day: Day): Month => day.slice(0, 7)
export const yearOf = (date: Day | Month) => date.slice(0, 4)
export const dayNumber = (day: Day) => Number(day.slice(8))

export function addDays(day: Day, count: number): Day {
  const date = at(day)
  date.setUTCDate(date.getUTCDate() + count)
  return toDay(date)
}

export const firstDay = (month: Month): Day => `${month}-01`

export function addMonths(month: Month, count: number): Month {
  const date = at(firstDay(month))
  date.setUTCMonth(date.getUTCMonth() + count)
  return monthOf(toDay(date))
}

export const lastDay = (month: Month): Day => addDays(firstDay(addMonths(month, 1)), -1)

export const daysOf = (month: Month): Day[] =>
  Array.from({ length: dayNumber(lastDay(month)) }, (_, index) => addDays(firstDay(month), index))

/** How many days of its week come before this one; weeks start on Monday. */
export const daysSinceMonday = (day: Day) => (at(day).getUTCDay() + 6) % 7

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const withYear = (text: string, day: Day, today: Day) =>
  yearOf(day) === yearOf(today) ? text : `${text} ${yearOf(day)}`

/** "grudzień" */
export const monthName = (month: Month) => monthAlone(firstDay(month))
/** "gru" */
export const shortMonthName = (month: Month) => monthName(month).slice(0, 3)
/** "Grudzień 2026" */
export const monthTitle = (month: Month) => `${capitalize(monthName(month))} ${yearOf(month)}`
/** "piątek, 18 grudnia" */
export const dayName = (day: Day) => `${weekday(day)}, ${dayAndMonth(day)}`
/** "Piątek, 18 grudnia", with the year unless it is this one. */
export const dayTitle = (day: Day, today: Day) =>
  withYear(capitalize(dayName(day)), day, today)

/** "Piątek" */
export const weekdayTitle = (day: Day) => capitalize(weekday(day))
/** "18 grudnia", with the year unless it is this one. */
export const dateTitle = (day: Day, today: Day) => withYear(dayAndMonth(day), day, today)

/**
 * "27–30 grudnia" or "27 grudnia – 2 stycznia 2027": from the first to the last day, with the year unless it is this
 * one, written once where both days share it.
 */
export function daysTitle(first: Day, last: Day, today: Day) {
  const end = dateTitle(last, today)
  if (monthOf(first) === monthOf(last)) return `${dayNumber(first)}–${end}`
  return `${yearOf(first) === yearOf(last) ? dayAndMonth(first) : dateTitle(first, today)} – ${end}`
}

/** "dziś", "za 25 dni", "3 dni temu" */
export function distance(day: Day, today: Day): string {
  const days = Math.round((at(day).getTime() - at(today).getTime()) / 86_400_000)
  if (days === 0) return 'dziś'
  if (days === 1) return 'jutro'
  if (days === 2) return 'pojutrze'
  if (days === -1) return 'wczoraj'
  return days > 0 ? `za ${days} dni` : `${-days} dni temu`
}
