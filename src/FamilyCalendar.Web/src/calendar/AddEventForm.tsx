import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { api, type MyFamily } from '../api'
import { explain } from '../messages'
import { newId } from '../newId'
import { Button } from '../ui/Button'
import { Cells, LongTextCell, PickerCell, TextCell } from '../ui/Cells'
import { Form, FormError } from '../ui/Form'
import { ConcernsField } from './ConcernsField'
import { daysTitle, dayTitle, monthOf, type Day } from './dates'
import { monthEventsQuery, rememberSavedEvent } from './events'
import { Icon } from '../ui/Icon'
import { LoadError } from './LoadError'
import { MonthGrid } from './MonthGrid'

type Props = {
  family: MyFamily
  initialDay: Day
  today: Day
  onCancel: () => void
  onSaved: (day: Day) => void
}

type Errors = { title?: string; endDate?: string; startTime?: string; endTime?: string }

const endDateError = 'Wybierz dzień nie wcześniejszy niż początek.'

export function AddEventForm({ family, initialDay, today, onCancel, onSaved }: Props) {
  const client = useQueryClient()
  // The same id in every attempt: the first one may have worked even though its answer got lost.
  const [id] = useState(newId)
  const [title, setTitle] = useState('')
  const [concerned, setConcerned] = useState<string[]>([])
  const [chosenDay, setChosenDay] = useState(initialDay)
  /** The last day of a Multi-day Event, or empty for one day. */
  const [endDate, setEndDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [place, setPlace] = useState('')
  const [note, setNote] = useState('')
  const [hasDetails, setHasDetails] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  // Past days are not offered, also when the form stays open past midnight.
  const date = chosenDay < today ? today : chosenDay
  const isEndTooEarly = !!endDate && endDate < date
  // A Multi-day Event takes whole days, so the hours are put aside.
  const isMultiDay = endDate > date

  const [viewedMonth, setViewedMonth] = useState(monthOf(date))
  const month = viewedMonth < monthOf(today) ? monthOf(today) : viewedMonth
  const busyDays = useQuery(monthEventsQuery(month))

  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  const days = useRef<HTMLDivElement>(null)
  const hours = useRef<HTMLDivElement>(null)
  const start = useRef<HTMLInputElement>(null)
  const end = useRef<HTMLInputElement>(null)

  const create = useMutation({
    mutationFn: api.createEvent,
    onSuccess: (_, saved) => rememberSavedEvent(client, saved),
  })

  const submit = () => {
    const found: Errors = {}
    if (!title.trim()) found.title = 'Wpisz nazwę, żeby zapisać wydarzenie.'
    if (isEndTooEarly) found.endDate = endDateError
    // The hours of a Multi-day Event are not on the screen, so they do not count.
    if (!isMultiDay) {
      // A half-typed hour reads as empty, which would silently save an all-day event.
      if (start.current?.validity.badInput) found.startTime = 'Wpisz godzinę i minuty, np. 10:00.'
      if (end.current?.validity.badInput) found.endTime = 'Wpisz godzinę i minuty, np. 11:00.'
      else if (startTime && endTime && endTime <= startTime) found.endTime = 'Wpisz godzinę późniejszą niż początek.'
    }
    setErrors(found)
    if (Object.keys(found).length > 0) return

    create.mutate(
      {
        id,
        familyId: family.id,
        title: title.trim(),
        date,
        endDate: isMultiDay ? endDate : null,
        startTime: (!isMultiDay && startTime) || null,
        // Without a start the end is not on the screen, so it does not count.
        endTime: (!isMultiDay && startTime && endTime) || null,
        place: place.trim() || null,
        note: note.trim() || null,
        concerns: family.members.filter((member) => concerned.includes(member.id)),
      },
      // Not called once the form is closed, so cancelling meanwhile leads nowhere.
      { onSuccess: () => onSaved(date) },
    )
  }

  // Each error goes away as soon as its field is right, without waiting for another attempt.
  return (
    <main className="calendar add-event">
      <Form errors={errors} busy={create.isPending} onSubmit={submit}>
        <div className="form-bar">
          <div>
            <Button kind="text" onClick={onCancel}>
              Anuluj
            </Button>
            <Button type="submit" busy={create.isPending}>
              Zapisz
            </Button>
          </div>
          {create.isError && <FormError>{explain(create.error)}</FormError>}
        </div>
        <h1 ref={heading} tabIndex={-1}>
          Nowe wydarzenie
        </h1>
        <Cells>
          <TextCell
            label="Nazwa"
            placeholder="np. Okulista"
            maxLength={100}
            value={title}
            error={title.trim() ? undefined : errors.title}
            onChange={setTitle}
          />
        </Cells>
        <ConcernsField members={family.members} value={concerned} onChange={setConcerned} />
        <div role="group" aria-label="Data">
          <p className="chosen-day" aria-live="polite">
            {isMultiDay ? daysTitle(date, endDate, today) : dayTitle(date, today)}
          </p>
          <MonthGrid
            heading="h2"
            futureOnly
            month={month}
            events={busyDays.data}
            families={[family]}
            selected={date}
            today={today}
            onMonth={setViewedMonth}
            onSelect={setChosenDay}
          />
          <LoadError queries={[busyDays]} />
        </div>
        <div className="days-or-hours" ref={days} tabIndex={-1} role="group" aria-label="Ile dni">
          <Cells>
            <PickerCell
              type="date"
              label="Do kiedy"
              whenEmpty="Ten sam dzień"
              min={date}
              value={endDate}
              // At once: the first day may have been moved past it without a word from this row.
              error={isEndTooEarly ? endDateError : undefined}
              onChange={setEndDate}
            />
          </Cells>
          {endDate && (
            <Button
              kind="text"
              onClick={() => {
                setEndDate('')
                // As with the hours below: the field must not open its picker.
                days.current?.focus()
              }}
            >
              Zmień na jeden dzień
            </Button>
          )}
        </div>
        {!isMultiDay && (
          <div className="days-or-hours" ref={hours} tabIndex={-1} role="group" aria-label="Pora wydarzenia">
            <Cells>
              <PickerCell
                type="time"
                ref={start}
                label={startTime ? 'Godzina od' : 'Godzina'}
                whenEmpty="Cały dzień"
                value={startTime}
                error={startTime ? undefined : errors.startTime}
                onChange={setStartTime}
              />
              {startTime && (
                <PickerCell
                  type="time"
                  ref={end}
                  label="Godzina do"
                  whenEmpty="Dodaj"
                  value={endTime}
                  error={endTime > startTime ? undefined : errors.endTime}
                  onChange={setEndTime}
                />
              )}
            </Cells>
            {startTime && (
              <Button
                kind="text"
                onClick={() => {
                  setStartTime('')
                  setEndTime('')
                  // The button disappears. The field must not take the focus: on the iPhone that opens
                  // the picker, which fills in the current hour.
                  hours.current?.focus()
                }}
              >
                Zmień na cały dzień
              </Button>
            )}
          </div>
        )}
        {hasDetails ? (
          <Cells>
            <TextCell label="Miejsce" autoFocus maxLength={200} value={place} onChange={setPlace} />
            <LongTextCell
              label="Notatka"
              hint="Nie wpisuj tu diagnoz ani wyników badań. Notatkę widzi cała rodzina."
              rows={2}
              maxLength={1000}
              value={note}
              onChange={setNote}
            />
          </Cells>
        ) : (
          <Button kind="text" onClick={() => setHasDetails(true)}>
            <Icon shape="plus" />
            Dodaj miejsce lub notatkę
          </Button>
        )}
      </Form>
    </main>
  )
}
