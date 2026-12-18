// Kalendarz: a calm month grid with search on top. Each person owns a fixed track under the day
// number, so a stroke's position AND color say who is busy, and multi-day events join into a line.
// The same month grid picks the date when adding.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Extras } from '../Extras'
import {
  MEMBERS, TODAY, byDay, cap, concernsPerson, dayMonth, dayNum, emptyDraft, flags, iso, listDay, member, monthName, relative,
  search, sorted, toggle, weekday, when, who, year, type CalEvent, type Draft, type VariantProps,
} from '../data'
import './VariantE.css'

const c = (color: string) => ({ '--c': color }) as CSSProperties
const count = (n: number) => {
  const few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
  return n === 1 ? '1 wydarzenie' : `${n} ${few ? 'wydarzenia' : 'wydarzeń'}`
}

export function VariantE(p: VariantProps) {
  const [day, setDay] = useState(TODAY)
  const [q, setQ] = useState('')
  useEffect(() => {
    const e = p.events.find(x => x.id === p.savedId)
    if (e) { setQ(''); setDay(e.date) }
  }, [p.savedId])
  if (p.adding) return <Form {...p} day={day} />

  const searching = q.trim().length > 2
  const found = searching ? search(p.events, q) : []
  const onDay = sorted(p.events).filter(e => e.date <= day && (e.endDate ?? e.date) >= day)
  const later = byDay(p.events.filter(e => e.date > day)).slice(0, 5)
  const show = (d: string) => { setQ(''); setDay(d); document.querySelector('.stage')?.scrollTo({ top: 0 }) }

  return (
    <div className="ve">
      <div className="ve-search">
        <input type="search" aria-label="Szukaj wydarzeń" placeholder="Szukaj, np. lekarz" value={q} onChange={e => setQ(e.target.value)} />
        {q && <button onClick={() => setQ('')}>Wyczyść</button>}
      </div>

      {searching && (
        <section className="ve-found" aria-live="polite">
          <p>{found.length ? `Znaleziono ${count(found.length)}` : 'Nic nie znaleziono. Spróbuj krótszego słowa, imienia albo miesiąca.'}</p>
          {found.map(e => (
            <button key={e.id} className={e.cancelled ? 'off' : ''} onClick={() => show(listDay(e))}>
              <span className="ve-big">{dayMonth(e.date)}{e.time && `, ${e.time}`}</span>
              <span>{cap(weekday(e.date))}, {relative(e.date)}</span>
              <Body e={e} />
            </button>
          ))}
        </section>
      )}

      <Month events={searching ? found : p.events} value={searching ? found[0]?.date ?? day : day} pick={show} marked={!searching} />

      {!searching && <>
        <section className="ve-day" aria-live="polite">
          <h2>{cap(weekday(day))}, {dayMonth(day)} <span>{relative(day)}</span></h2>
          {onDay.map(e => <Entry key={e.id} e={e} />)}
          {!onDay.length && <p>Wolny dzień.</p>}
        </section>
        {later.length > 0 && <section className="ve-later">
          <h2>Potem</h2>
          {later.flatMap(([d, es]) => es.map(e => (
            <button key={e.id} className={e.cancelled ? 'off' : ''} onClick={() => show(d)}>
              <span>{dayMonth(d)}</span><b>{e.title}</b><span>{e.cancelled ? 'odwołane' : when(e)}</span>
            </button>
          )))}
        </section>}
      </>}
      <button className="ve-main" onClick={p.openAdd}>Dodaj wydarzenie</button>
    </div>
  )
}

function Entry({ e }: { e: CalEvent }) {
  return (
    <article className={e.cancelled ? 'off' : ''}>
      <span className={e.time && !e.endDate ? 've-time' : 've-time word'}>{when(e)}</span>
      <div><Body e={e} /></div>
    </article>
  )
}

function Body({ e }: { e: CalEvent }) {
  return <>
    <b className="ve-title">{e.title}</b>
    <span className="ve-who">{e.sharedFrom || !e.concerns.length ? cap(who(e)) : e.concerns.map(id => <i key={id} style={c(member(id).color)}>{member(id).name}</i>)}</span>
    {e.place && <span>{e.place}</span>}
    {e.note && <span>{e.note}</span>}
    {flags(e).length > 0 && <span>{cap(flags(e).join(', '))}</span>}
  </>
}

function Month({ events, value, pick, marked = true }: { events: CalEvent[]; value: string; pick: (d: string) => void; marked?: boolean }) {
  const [ym, setYm] = useState(value.slice(0, 7))
  useEffect(() => setYm(value.slice(0, 7)), [value])
  const touch = useRef(0)
  const [y, m] = ym.split('-').map(Number)
  const shift = (n: number) => iso(new Date(y, m - 1 + n, 1, 12)).slice(0, 7)
  const atStart = ym <= TODAY.slice(0, 7)
  const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const days = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`)
  return (
    <section className="ve-month"
      onTouchStart={e => { touch.current = e.touches[0].clientX }}
      onTouchEnd={e => { const dx = e.changedTouches[0].clientX - touch.current; if (dx < -60) setYm(shift(1)); if (dx > 60 && !atStart) setYm(shift(-1)) }}>
      <header>
        <h1>{cap(monthName(ym + '-01'))} <span>{year(ym + '-01')}</span></h1>
        <button type="button" disabled={atStart} aria-label="Poprzedni miesiąc" onClick={() => setYm(shift(-1))}>{monthName(shift(-1) + '-01')}</button>
        <button type="button" aria-label="Następny miesiąc" onClick={() => setYm(shift(1))}>{monthName(shift(1) + '-01')}</button>
      </header>
      <div className="ve-grid">
        {['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd'].map(x => <span key={x} aria-hidden>{x}</span>)}
        {days.map((d, i) => {
          const here = events.filter(e => !e.cancelled && e.date <= d && (e.endDate ?? e.date) >= d)
          const covers = (id: string, pred: (e: CalEvent) => boolean) => here.some(e => concernsPerson(e, id) && pred(e))
          return (
            <button type="button" key={d} disabled={d < TODAY} style={i === 0 ? { gridColumnStart: blanks + 1 } : undefined}
              className={`${d === TODAY ? 'today' : ''}${!marked && !here.length ? ' dim' : ''}`}
              aria-pressed={marked && d === value} aria-label={`${dayMonth(d)}, ${here.length ? here.map(e => e.title).join(', ') : 'wolne'}`} onClick={() => pick(d)}>
              <b>{dayNum(d)}</b>
              {here.some(e => e.sharedFrom) && <em />}
              <span className="ve-tracks">{MEMBERS.map(x => (
                <i key={x.id} style={c(x.color)} className={`${covers(x.id, () => true) ? 'on' : ''}${covers(x.id, e => e.date < d) ? ' from' : ''}${covers(x.id, e => (e.endDate ?? e.date) > d) ? ' to' : ''}`} />
              ))}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function Form(p: VariantProps & { day: string }) {
  const [d, setD] = useState<Draft>(() => ({ ...emptyDraft(), date: p.day }))
  const set = (x: Partial<Draft>) => setD(o => ({ ...o, ...x }))
  return (
    <form className="ve ve-form" onSubmit={e => { e.preventDefault(); p.save(d) }}>
      <button type="button" className="ve-cancel" onClick={p.closeAdd}>Anuluj</button>
      <label>Co się dzieje?<input className="ve-what" required value={d.title} onChange={e => set({ title: e.target.value })} /></label>
      <fieldset><legend>Kogo dotyczy? {!d.concerns.length && <b>Całej rodziny</b>}</legend>
        <div className="ve-people">{MEMBERS.map(m => <button type="button" key={m.id} style={c(m.color)} aria-pressed={d.concerns.includes(m.id)} onClick={() => set({ concerns: toggle(d.concerns, m.id) })}>{m.name}</button>)}</div>
      </fieldset>
      <Month events={p.events} value={d.date} pick={date => set({ date })} />
      <label>Godzina, {weekday(d.date)}, {dayMonth(d.date)}<input type="time" value={d.time ?? ''} onChange={e => set({ time: e.target.value || undefined })} /></label>
      <p>{d.time ? '' : 'Bez godziny zapisze się na cały dzień.'}</p>
      <Extras d={d} set={set} />
      <button className="ve-main" disabled={!d.title.trim()}>Zapisz</button>
    </form>
  )
}
