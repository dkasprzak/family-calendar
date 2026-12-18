// Odjazdy: the yellow railway departures poster. Everything at once, scanned by time.
// Adding = tapping day and hour on a pad, the keyboard is only needed for the title.
import { useEffect, useState } from 'react'
import { Extras } from '../Extras'
import {
  TODAY, MEMBERS, addDays, byDay, cap, dayMonth, dayNum, emptyDraft, flags, member, monthName, relative, search, toggle,
  weekday, weekdayShort, when, who, type CalEvent, type Draft, type VariantProps,
} from '../data'
import './VariantC.css'

export function VariantC(p: VariantProps) {
  const [q, setQ] = useState('')
  const found = search(p.events, q)
  const days = byDay(found)
  const months = [...new Set(days.map(([d]) => d.slice(0, 7)))]
  useEffect(() => { if (p.savedId) { setQ(''); setTimeout(() => document.getElementById(p.savedId!)?.scrollIntoView({ block: 'center' }), 50) } }, [p.savedId])

  return (
    <div className="vc">
      <header>
        <h1>Agenda</h1>
        <nav aria-label="Miesiące">
          {months.map(m => <button key={m} onClick={() => document.getElementById(`m-${m}`)?.scrollIntoView()}>{monthName(m + '-01')}</button>)}
        </nav>
      </header>
      <main>
        {days.map(([day, events], i) => (
          <section key={day} id={days[i - 1]?.[0].slice(0, 7) !== day.slice(0, 7) ? `m-${day.slice(0, 7)}` : undefined}>
            <h2><span>{cap(weekday(day))}, {dayMonth(day)}</span><span>{relative(day)}</span></h2>
            {events.map(e => <Row key={e.id} e={e} fresh={e.id === p.savedId} />)}
          </section>
        ))}
        {!days.length && <p className="vc-none">Brak takich wydarzeń. Wpisz krótsze słowo albo osobę.</p>}
      </main>
      <footer>
        <input type="search" aria-label="Szukaj" placeholder="Szukaj: lekarz, Krysia, styczeń" value={q} onChange={e => setQ(e.target.value)} />
        <button onClick={p.openAdd}>Dodaj</button>
      </footer>
      {p.adding && <Pad {...p} />}
    </div>
  )
}

function Row({ e, fresh }: { e: CalEvent; fresh: boolean }) {
  const notes = flags(e)
  return (
    <details id={e.id} className={`vc-row${e.cancelled ? ' off' : ''}${fresh ? ' fresh' : ''}`}>
      <summary>
        <span className={e.time ? 'vc-time' : 'vc-time word'}>{when(e)}</span>
        <span className="vc-what">
          <b>{e.title}</b>
          <span className="vc-who">
            {e.sharedFrom || !e.concerns.length ? who(e) : e.concerns.map(id => <i key={id}><s style={{ background: member(id).color }} />{member(id).name}</i>)}
          </span>
          {e.cancelled && <strong>Odwołane</strong>}
        </span>
      </summary>
      <div className="vc-more">
        {e.sharedFrom ? <p>Druga rodzina udostępniła tylko tytuł i termin.</p> : <>
          <p>{e.place ?? 'Bez miejsca'}</p>
          {e.note && <p>{e.note}</p>}
          {notes.length > 0 && <p>{cap(notes.join(', '))}</p>}
        </>}
      </div>
    </details>
  )
}

const HOURS = Array.from({ length: 15 }, (_, i) => i + 7)

function Pad(p: VariantProps) {
  const [d, setD] = useState<Draft>(emptyDraft)
  const set = (x: Partial<Draft>) => setD(o => ({ ...o, ...x }))
  const [h, m] = d.time?.split(':') ?? []
  const strip = Array.from({ length: 14 }, (_, i) => addDays(TODAY, i))
  return (
    <form className="vc-pad" role="dialog" aria-label="Dodaj wydarzenie" onSubmit={e => { e.preventDefault(); p.save(d) }}>
      <div className="vc-ticket">
        <div><b>{d.time ?? 'cały dzień'}</b><span>{cap(weekday(d.date))}, {dayMonth(d.date)}</span></div>
        <button type="button" onClick={p.closeAdd}>Anuluj</button>
      </div>
      <div className="vc-scroll">
        <label className="vc-title">Co?<input required value={d.title} onChange={e => set({ title: e.target.value })} /></label>
        <fieldset><legend>Kogo dotyczy? {!d.concerns.length && 'Całej rodziny'}</legend>
          <div className="vc-people">{MEMBERS.map(x => (
            <button type="button" key={x.id} aria-pressed={d.concerns.includes(x.id)} onClick={() => set({ concerns: toggle(d.concerns, x.id) })}><s style={{ background: x.color }} />{x.name}</button>
          ))}</div>
        </fieldset>
        <fieldset><legend>Dzień</legend>
          <div className="vc-strip">{strip.map(x => (
            <button type="button" key={x} aria-pressed={x === d.date} aria-label={`${weekday(x)}, ${dayMonth(x)}`} onClick={() => set({ date: x })}><b>{dayNum(x)}</b>{weekdayShort(x)}</button>
          ))}</div>
          <label className="vc-other">Późniejsza data<input type="date" min={TODAY} required value={d.date} onChange={e => e.target.value && set({ date: e.target.value })} /></label>
        </fieldset>
        <fieldset><legend>Godzina</legend>
          <div className="vc-hours">
            {HOURS.map(x => <button type="button" key={x} aria-pressed={h === String(x)} onClick={() => set({ time: `${x}:${m ?? '00'}` })}>{x}</button>)}
          </div>
          <div className="vc-mins">
            {['00', '15', '30', '45'].map(x => <button type="button" key={x} disabled={!h} aria-pressed={m === x} onClick={() => set({ time: `${h}:${x}` })}>:{x}</button>)}
            <button type="button" className="wide" aria-pressed={!d.time} onClick={() => set({ time: undefined })}>cały dzień</button>
          </div>
        </fieldset>
        <Extras d={d} set={set} />
      </div>
      <button className="vc-save" disabled={!d.title.trim()}>Zapisz</button>
    </form>
  )
}
