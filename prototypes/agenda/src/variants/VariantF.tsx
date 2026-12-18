// Klasyczny: the familiar month calendar, carefully made. Dots under dates, the day's events below,
// search that answers "when" in the largest type on the screen.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Extras } from '../Extras'
import {
  MEMBERS, TODAY, byDay, cap, concernsPerson, dayMonth, dayNum, emptyDraft, flags, iso, listDay, member, monthName, relative,
  search, sorted, toggle, weekday, when, year, type CalEvent, type Draft, type VariantProps,
} from '../data'
import './VariantF.css'

// Blue is the app's action color here, so Marek gets teal: no person may share it.
const colorOf = (id: string) => (id === 'marek' ? '#00798C' : member(id).color)
const c = (id: string) => ({ '--c': colorOf(id) }) as CSSProperties
const covers = (e: CalEvent, d: string) => e.date <= d && (e.endDate ?? e.date) >= d
/** "27 grudnia", "27 grudnia – 2 stycznia" or "27–29 grudnia". */
const span = (e: CalEvent) =>
  !e.endDate ? dayMonth(e.date) : e.endDate.slice(0, 7) === e.date.slice(0, 7) ? `${dayNum(e.date)}–${dayMonth(e.endDate)}` : `${dayMonth(e.date)} – ${dayMonth(e.endDate)}`
const minutes = (e: CalEvent) => (e.time ?? '0:00').padStart(5, '0')
const month = (d: string) => d.slice(0, 7)
const count = (n: number) => {
  const few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
  return n === 1 ? '1 wydarzenie' : `${n} ${few ? 'wydarzenia' : 'wydarzeń'}`
}

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>
const ICON = { search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.3 15.3 20 20', prev: 'M14.5 6 8.5 12l6 6', next: 'm9.5 6 6 6-6 6', plus: 'M12 5v14M5 12h14', check: 'm5 12.5 4.5 4.5L19 7.5' }

const toTop = () => { document.querySelector('.stage')?.scrollTo({ top: 0 }) }

export function VariantF(p: VariantProps) {
  const [day, setDay] = useState(TODAY)
  const [ym, setYm] = useState(month(TODAY))
  const [q, setQ] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const open = (d: string) => { setDay(d); setYm(month(d)) }
  useEffect(() => {
    const e = p.events.find(x => x.id === p.savedId)
    if (e) { setQ(''); open(e.date) }
  }, [p.savedId])
  useEffect(toTop, [q, p.adding, p.savedId])
  if (p.adding) return <Form {...p} day={day} />

  const searching = q.trim().length > 2
  const found = searching ? search(p.events, q) : []
  const onDay = p.events.filter(e => covers(e, day)).sort((a, b) => minutes(a).localeCompare(minutes(b)))
  const later = byDay(p.events.filter(e => e.date > day)).flatMap(([, es]) => es).slice(0, 6)
  const show = (d: string) => { setQ(''); open(d); toTop() }

  return (
    <div className="vf">
      <div className="vf-search">
        <label>
          <Icon d={ICON.search} />
          <input ref={input} type="search" enterKeyHint="search" aria-label="Szukaj wydarzeń" placeholder="Szukaj, np. lekarz" value={q}
            onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setQ('') }} />
        </label>
        {q && <button onClick={() => { setQ(''); input.current?.focus() }}>Wyczyść</button>}
      </div>

      {searching ? (
        <section className="vf-found" aria-live="polite">
          {found.length
            ? <p>{count(found.length)}</p>
            : <div className="vf-none"><h2>Nie ma takiego wydarzenia</h2><p>Spróbuj krótszego słowa, imienia albo nazwy miesiąca.</p></div>}
          {found.map(e => (
            <button key={e.id} className={e.cancelled ? 'vf-event off' : 'vf-event'} onClick={() => show(listDay(e))}>
              <strong>{span(e)}{e.time && `, ${e.time}`}</strong>
              <span className="vf-soft">{cap(weekday(e.date))}, {relative(listDay(e))}{!e.time && !e.endDate && ', cały dzień'}</span>
              <Details e={e} />
            </button>
          ))}
        </section>
      ) : (
        <>
          <Month events={p.events} ym={ym} setYm={setYm} value={day} pick={setDay} />
          <section className="vf-day" aria-live="polite">
            <header>
              <h2>{cap(weekday(day))}, {dayMonth(day)} <span className="vf-soft">{relative(day)}</span></h2>
              {(day !== TODAY || ym !== month(TODAY)) && <button className="vf-text" onClick={() => open(TODAY)} aria-label="Wróć do dziś">Dziś</button>}
            </header>
            {onDay.map(e => <div key={e.id} className={e.cancelled ? 'vf-event off' : 'vf-event'}><Details e={e} time /></div>)}
            {!onDay.length && <p className="vf-soft">Nic nie zapisano na ten dzień.</p>}
          </section>
          {later.length > 0 && (
            <section className="vf-later">
              <h2>Potem</h2>
              {later.map(e => (
                <button key={e.id} className={e.cancelled ? 'off' : ''} onClick={() => show(listDay(e))}>
                  <span className="vf-date"><b>{dayNum(e.date)}</b>{monthName(e.date).slice(0, 3)}</span>
                  <span><b className="vf-title">{e.title}</b><span className="vf-meta vf-soft">{e.cancelled ? 'Odwołane' : cap(when(e))}, <Who e={e} /></span></span>
                </button>
              ))}
            </section>
          )}
        </>
      )}
      <button className="vf-add" onClick={p.openAdd}><Icon d={ICON.plus} />Dodaj</button>
    </div>
  )
}

function Details({ e, time }: { e: CalEvent; time?: boolean }) {
  const extra = flags(e).filter(x => x !== 'odwołane')
  return <>
    <b className="vf-title">{e.title}</b>
    {e.cancelled && <span className="vf-cancelled">Odwołane</span>}
    <span className="vf-meta">{time && <span className="vf-when">{cap(when(e))},</span>} <Who e={e} /></span>
    {e.place && <span className="vf-soft">{e.place}</span>}
    {e.note && <span className="vf-soft">{e.note}</span>}
    {extra.length > 0 && <span className="vf-soft">{cap(extra.join(', '))}</span>}
  </>
}

function Who({ e }: { e: CalEvent }) {
  if (e.sharedFrom) return <>udostępnia rodzina {e.sharedFrom}</>
  if (!e.concerns.length) return <>cała rodzina</>
  return <>{e.concerns.map(id => <span key={id} className="vf-who" style={c(id)}><i />{member(id).name}</span>)}</>
}

type MonthProps = { events: CalEvent[]; ym: string; setYm: (ym: string) => void; value: string; pick: (d: string) => void; futureOnly?: boolean }

function Month({ events, ym, setYm, value, pick, futureOnly }: MonthProps) {
  const last = useRef(ym)
  const dir = useMemo(() => {
    const from = last.current
    last.current = ym
    return ym > from ? 'fwd' : ym < from ? 'back' : ''
  }, [ym])
  const touch = useRef<[number, number]>([0, 0])

  const [y, m] = ym.split('-').map(Number)
  const shift = (n: number) => iso(new Date(y, m - 1 + n, 1, 12)).slice(0, 7)
  const atStart = futureOnly && ym <= TODAY.slice(0, 7)
  const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const days = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`)
  const short = (s: string) => monthName(s + '-01').slice(0, 3)

  return (
    <section className="vf-month"
      onTouchStart={e => { touch.current = [e.touches[0].clientX, e.touches[0].clientY] }}
      onTouchEnd={e => {
        const dx = e.changedTouches[0].clientX - touch.current[0]
        const dy = e.changedTouches[0].clientY - touch.current[1]
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
        if (dx < 0) setYm(shift(1)); else if (!atStart) setYm(shift(-1))
      }}>
      <header>
        <h1 aria-live="polite">{cap(monthName(ym + '-01'))} {year(ym + '-01')}</h1>
        <button type="button" disabled={atStart} aria-label={`Poprzedni miesiąc: ${monthName(shift(-1) + '-01')}`} onClick={() => setYm(shift(-1))}><Icon d={ICON.prev} />{short(shift(-1))}</button>
        <button type="button" aria-label={`Następny miesiąc: ${monthName(shift(1) + '-01')}`} onClick={() => setYm(shift(1))}>{short(shift(1))}<Icon d={ICON.next} /></button>
      </header>
      <div className="vf-grid vf-names" aria-hidden>{['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd'].map(x => <span key={x}>{x}</span>)}</div>
      <div key={ym} className={`vf-grid ${dir}`}>
        {days.map((d, i) => {
          const all = events.filter(e => covers(e, d))
          const here = all.filter(e => !e.cancelled)
          const busy = MEMBERS.filter(x => here.some(e => concernsPerson(e, x.id)))
          return (
            <button type="button" key={d} disabled={futureOnly && d < TODAY} className={d === TODAY ? 'today' : d < TODAY ? 'past' : ''} aria-current={d === TODAY ? 'date' : undefined}
              style={i === 0 ? { gridColumnStart: blanks + 1 } : undefined} aria-pressed={d === value}
              aria-label={`${weekday(d)}, ${dayMonth(d)}: ${all.length ? all.map(e => e.title + (e.cancelled ? ' (odwołane)' : '')).join(', ') : 'nic nie zapisano'}`} onClick={() => pick(d)}>
              <b>{dayNum(d)}</b>
              <span>{busy.map(x => <i key={x.id} style={c(x.id)} />)}{here.some(e => e.sharedFrom) && <i className="shared" />}{all.length > here.length && <i className="cancelled" />}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function Form(p: VariantProps & { day: string }) {
  const [d, setD] = useState<Draft>(() => ({ ...emptyDraft(), date: p.day < TODAY ? TODAY : p.day }))
  const [ym, setYm] = useState(month(d.date))
  const [missing, setMissing] = useState(false)
  const title = useRef<HTMLInputElement>(null)
  const set = (x: Partial<Draft>) => setD(o => ({ ...o, ...x }))
  const submit = () => {
    if (d.title.trim()) return p.save({ ...d, time: d.time?.replace(/^0/, '') })
    setMissing(true)
    title.current?.focus()
  }
  return (
    <form className="vf vf-form" noValidate onSubmit={e => { e.preventDefault(); submit() }}>
      <div className="vf-bar">
        <button type="button" className="vf-text" onClick={p.closeAdd}>Anuluj</button>
        <button className="vf-save">Zapisz</button>
      </div>
      <h1>Nowe wydarzenie</h1>
      <label className="vf-field">Co się dzieje?
        <input ref={title} value={d.title} placeholder="np. Okulista" aria-invalid={missing} aria-describedby="vf-missing" onChange={e => { set({ title: e.target.value }); setMissing(false) }} />
        <span id="vf-missing" role="alert">{missing && 'Wpisz nazwę, żeby zapisać wydarzenie.'}</span>
      </label>
      <fieldset className="vf-field">
        <legend>Kogo dotyczy?</legend>
        <div className="vf-people">
          <button type="button" aria-pressed={!d.concerns.length} onClick={() => set({ concerns: [] })}>{!d.concerns.length && <Icon d={ICON.check} />}Cała rodzina</button>
          {MEMBERS.map(m => {
            const on = d.concerns.includes(m.id)
            return <button type="button" key={m.id} style={c(m.id)} aria-pressed={on} onClick={() => set({ concerns: toggle(d.concerns, m.id) })}>{on ? <Icon d={ICON.check} /> : <i />}{m.name}</button>
          })}
        </div>
      </fieldset>
      <div className="vf-field">
        <p>Kiedy?</p>
        <p className="vf-chosen">{cap(weekday(d.date))}, {dayMonth(d.date)}</p>
      </div>
      <Month events={p.events} ym={ym} setYm={setYm} value={d.date} pick={date => set({ date })} futureOnly />
      <div className="vf-field">
        <label htmlFor="vf-time">O której?</label>
        <div className="vf-time">
          <input id="vf-time" type="time" value={d.time ?? ''} onChange={e => set({ time: e.target.value || undefined })} />
          {d.time ? <button type="button" className="vf-text" onClick={() => set({ time: undefined })}>Cały dzień</button> : <span className="vf-soft">Bez godziny: cały dzień</span>}
        </div>
      </div>
      <Extras d={d} set={set} />
    </form>
  )
}
