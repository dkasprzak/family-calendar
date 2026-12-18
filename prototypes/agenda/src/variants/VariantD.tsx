// Linie: every person is a line on a transit map, events are stations on it.
// Adding = building a short line: who, what, when, what time.
import { useEffect, useState, type CSSProperties } from 'react'
import { Extras } from '../Extras'
import {
  MEMBERS, TODAY, byDay, cap, concernsPerson, dayMonth, dayNum, emptyDraft, flags, iso, member, monthName, relative, search, toggle,
  weekday, weekdayShort, when, who, year, type CalEvent, type Draft, type VariantProps,
} from '../data'
import './VariantD.css'

const gutter = (i: number) => 4 + i * 6 // % of the width
const c = (color: string) => ({ '--c': color }) as CSSProperties

export function VariantD(p: VariantProps) {
  const [person, setPerson] = useState<string>()
  const [q, setQ] = useState('')
  useEffect(() => { if (p.savedId) { setQ(''); setPerson(undefined); setTimeout(() => document.getElementById(p.savedId!)?.scrollIntoView({ block: 'center' }), 50) } }, [p.savedId])
  if (p.adding) return <Route {...p} />
  const days = byDay(search(p.events, q, person))
  const dim = (id: string) => (person && person !== id ? '#d3d8de' : member(id).color)

  return (
    <div className="vd">
      <header>
        <div className="vd-heads">
          {MEMBERS.map(m => <button key={m.id} style={c(dim(m.id))} aria-pressed={person === m.id} onClick={() => setPerson(person === m.id ? undefined : m.id)}>{m.name}</button>)}
        </div>
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden>
          {MEMBERS.map((m, i) => <path key={m.id} d={`M${10 + i * 20} 0 C${10 + i * 20} 26 ${gutter(i)} 12 ${gutter(i)} 40`} stroke={dim(m.id)} />)}
        </svg>
      </header>
      <main>
        <div className="vd-lines" aria-hidden>{MEMBERS.map((m, i) => <span key={m.id} style={{ left: `${gutter(i)}%`, background: dim(m.id) }} />)}</div>
        <label className="vd-search">Szukaj<input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="np. lekarz" /></label>
        {days.map(([day, events], i) => (
          <section key={day}>
            {days[i - 1]?.[0].slice(0, 7) !== day.slice(0, 7) && <h2>{cap(monthName(day))} {year(day)}</h2>}
            <h3><b>{weekdayShort(day)} {dayNum(day)}</b> <span>{relative(day)}</span></h3>
            {events.map(e => <Stop key={e.id} e={e} fresh={e.id === p.savedId} />)}
          </section>
        ))}
        {!days.length && <p className="vd-none">Na tej linii nic nie ma.</p>}
      </main>
      <button className="vd-main" onClick={p.openAdd}>Dodaj wydarzenie</button>
    </div>
  )
}

function Stop({ e, fresh }: { e: CalEvent; fresh: boolean }) {
  const on = MEMBERS.map((m, i) => ({ m, i })).filter(x => concernsPerson(e, x.m.id))
  const a = on.length ? gutter(on[0].i) : gutter(0)
  const b = on.length ? gutter(on.at(-1)!.i) : gutter(4)
  return (
    <details id={e.id} className={`vd-stop${e.cancelled ? ' off' : ''}${fresh ? ' fresh' : ''}`}>
      <summary>
        {on.length !== 1 && <span className={e.sharedFrom ? 'vd-bar ext' : 'vd-bar'} style={{ left: `${a}%`, width: `${b - a}%` }} aria-hidden />}
        {on.map(({ m, i }) => <span key={m.id} className="vd-dot" style={{ left: `${gutter(i)}%`, ...c(m.color) }} aria-hidden />)}
        <b>{e.title}</b>
        <span>{when(e)}, {who(e)}</span>
        {e.cancelled && <strong>Odwołane</strong>}
      </summary>
      <div>
        {e.sharedFrom ? <p>Widać tylko tytuł i termin.</p> : <p>{e.place ?? 'Bez miejsca'}</p>}
        {e.note && <p>{e.note}</p>}
        {flags(e).length > 0 && <p>{cap(flags(e).join(', '))}</p>}
      </div>
    </details>
  )
}

function Route(p: VariantProps) {
  const [d, setD] = useState<Draft>(emptyDraft)
  const [step, setStep] = useState(0)
  const set = (x: Partial<Draft>) => setD(o => ({ ...o, ...x }))
  const color = d.concerns.length === 1 ? member(d.concerns[0]).color : '#1d2a3a'
  const steps = [
    { q: 'Kogo dotyczy?', a: d.concerns.length ? d.concerns.map(id => member(id).name).join(', ') : 'Cała rodzina', ok: true, body: (
      <div className="vd-who">{MEMBERS.map(m => <button type="button" key={m.id} style={c(m.color)} aria-pressed={d.concerns.includes(m.id)} onClick={() => set({ concerns: toggle(d.concerns, m.id) })}>{m.name}</button>)}
        <p>{d.concerns.length ? '' : 'Nikt niezaznaczony znaczy: cała rodzina.'}</p></div>) },
    { q: 'Co?', a: d.title, ok: !!d.title.trim(), body: <input autoFocus aria-label="Co" value={d.title} onChange={e => set({ title: e.target.value })} /> },
    { q: 'Którego?', a: `${cap(weekday(d.date))}, ${dayMonth(d.date)}`, ok: true, body: <Month events={p.events} value={d.date} pick={date => set({ date })} /> },
    { q: 'O której?', a: d.time ?? 'Cały dzień', ok: true, body: <>
      <input type="time" aria-label="Godzina" value={d.time ?? ''} onChange={e => set({ time: e.target.value || undefined })} />
      <p>Puste znaczy: cały dzień.</p><Extras d={d} set={set} /></> },
  ]
  const last = step === steps.length - 1
  return (
    <form className="vd vd-route" style={c(color)} onSubmit={e => { e.preventDefault(); last ? p.save(d) : setStep(step + 1) }}>
      <button type="button" className="vd-cancel" onClick={p.closeAdd}>Anuluj</button>
      <ol>
        {steps.map((s, i) => (
          <li key={s.q} className={i === step ? 'now' : i < step ? 'done' : 'next'}>
            {i < step ? <button type="button" onClick={() => setStep(i)}><span>{s.q}</span><b>{s.a}</b></button> : <h2>{s.q}</h2>}
            {i === step && s.body}
          </li>
        ))}
      </ol>
      <button className="vd-main" disabled={!steps[step].ok}>{last ? 'Zapisz' : 'Dalej'}</button>
    </form>
  )
}

/** Month grid that shows which days are already taken, and by whom. */
function Month({ events, value, pick }: { events: CalEvent[]; value: string; pick: (d: string) => void }) {
  const [ym, setYm] = useState(value.slice(0, 7))
  const [y, m] = ym.split('-').map(Number)
  const move = (n: number) => setYm(iso(new Date(y, m - 1 + n, 1, 12)).slice(0, 7))
  const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const days = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`)
  return (
    <div className="vd-month">
      <div><button type="button" disabled={ym <= TODAY.slice(0, 7)} onClick={() => move(-1)}>Wstecz</button><b>{cap(monthName(ym + '-01'))} {y}</b><button type="button" onClick={() => move(1)}>Dalej</button></div>
      <div className="grid">
        {['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd'].map(x => <span key={x}>{x}</span>)}
        {Array.from({ length: blanks }, (_, i) => <span key={i} />)}
        {days.map(day => {
          const busy = events.filter(e => !e.cancelled && e.date <= day && (e.endDate ?? e.date) >= day)
          const people = MEMBERS.filter(x => busy.some(e => concernsPerson(e, x.id)))
          return (
            <button type="button" key={day} disabled={day < TODAY} aria-pressed={day === value} aria-label={`${dayMonth(day)}${people.length ? `, zajęte: ${people.map(x => x.name).join(', ')}` : ''}`} onClick={() => pick(day)}>
              {dayNum(day)}<i>{people.map(x => <s key={x.id} style={{ background: x.color }} />)}</i>
            </button>
          )
        })}
      </div>
    </div>
  )
}
