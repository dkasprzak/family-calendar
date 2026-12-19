import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { explain } from '../messages'
import { newId } from '../newId'
import { Button } from '../ui/Button'
import { Field, Form, FormError, TextArea } from '../ui/Form'
import { dayTitle, monthOf, type Day } from './dates'
import { monthEventsQuery, rememberSavedEvent } from './events'
import { LoadError } from './LoadError'
import { MonthGrid } from './MonthGrid'

type Props = {
  familyId: string
  initialDay: Day
  today: Day
  onCancel: () => void
  onSaved: (day: Day) => void
}

type Errors = { title?: string; startTime?: string; endTime?: string }

export function AddEventForm({ familyId, initialDay, today, onCancel, onSaved }: Props) {
  const client = useQueryClient()
  // The same id in every attempt: the first one may have worked even though its answer got lost.
  const [id] = useState(newId)
  const [title, setTitle] = useState('')
  const [chosenDay, setChosenDay] = useState(initialDay)
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [place, setPlace] = useState('')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  // Past days are not offered, also when the form stays open past midnight.
  const date = chosenDay < today ? today : chosenDay

  const [viewedMonth, setViewedMonth] = useState(monthOf(date))
  const month = viewedMonth < monthOf(today) ? monthOf(today) : viewedMonth
  const busyDays = useQuery(monthEventsQuery(month))

  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  const start = useRef<HTMLInputElement>(null)
  const end = useRef<HTMLInputElement>(null)

  const create = useMutation({
    mutationFn: api.createEvent,
    onSuccess: (_, saved) => rememberSavedEvent(client, saved),
  })

  const submit = () => {
    const found: Errors = {}
    if (!title.trim()) found.title = 'Wpisz nazwę, żeby zapisać wydarzenie.'
    // A half-typed hour reads as empty, which would silently save an all-day event.
    if (start.current?.validity.badInput) found.startTime = 'Wpisz godzinę i minuty, np. 10:00.'
    if (end.current?.validity.badInput) found.endTime = 'Wpisz godzinę i minuty, np. 11:00.'
    else if (startTime && endTime && endTime <= startTime) found.endTime = 'Wpisz godzinę późniejszą niż początek.'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    create.mutate(
      {
        id,
        familyId,
        title: title.trim(),
        date,
        startTime: startTime || null,
        // Clearing the start hides the end, so it no longer counts.
        endTime: (startTime && endTime) || null,
        place: place.trim() || null,
        note: note.trim() || null,
      },
      // Not called once the form is closed, so cancelling meanwhile leads nowhere.
      { onSuccess: () => onSaved(date) },
    )
  }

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
        <Field
          label="Co się dzieje?"
          placeholder="np. Okulista"
          maxLength={100}
          value={title}
          error={errors.title}
          onChange={setTitle}
        />
        <div role="group" aria-labelledby="day-question">
          <p className="soft" id="day-question">
            Kiedy?
          </p>
          <p className="chosen-day" aria-live="polite">
            {dayTitle(date, today)}
          </p>
          <MonthGrid
            heading="h2"
            futureOnly
            month={month}
            events={busyDays.data}
            selected={date}
            today={today}
            onMonth={setViewedMonth}
            onSelect={setChosenDay}
          />
          <LoadError queries={[busyDays]} />
        </div>
        <div className="hours">
          <Field ref={start} type="time" label="O której?" value={startTime} error={errors.startTime} onChange={setStartTime} />
          {startTime ? (
            <>
              <Field
                ref={end}
                type="time"
                label="Do której? (jeśli wiadomo)"
                value={endTime}
                error={errors.endTime}
                onChange={setEndTime}
              />
              <Button
                kind="text"
                onClick={() => {
                  setStartTime('')
                  setEndTime('')
                  start.current?.focus()
                }}
              >
                Cały dzień
              </Button>
            </>
          ) : (
            <p className="soft">Bez godziny: cały dzień</p>
          )}
        </div>
        <details>
          <summary>Więcej: miejsce, notatka</summary>
          <Field label="Miejsce" maxLength={200} value={place} onChange={setPlace} />
          <TextArea
            label="Notatka"
            hint="Nie wpisuj tu diagnoz ani wyników badań. Notatkę widzi cała rodzina."
            rows={3}
            maxLength={1000}
            value={note}
            onChange={setNote}
          />
        </details>
      </Form>
    </main>
  )
}
