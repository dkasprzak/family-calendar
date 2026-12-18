// Zdzierak: a tear-off wall calendar. One day per screen, empty days are skipped.
// Adding = filling in a blank leaf.
import { useEffect, useRef, useState } from 'react'
import { Extras } from '../Extras'
import {
  MEMBERS, TODAY, addDays, byDay, cap, dayMonth, dayNum, emptyDraft, flags, isRedDay, listDay, member, monthName, relative,
  search, toggle, weekday, when, who, year, type CalEvent, type VariantProps,
} from '../data'
import './VariantA.css'

export function VariantA(p: VariantProps) {
  const [day, setDay] = useState(TODAY)
  const [tearing, setTearing] = useState<string>()
  const [finding, setFinding] = useState(false)
  const touch = useRef<number>(0)
  const days = byDay(p.events)
  const i = Math.max(0, days.findIndex(([d]) => d === day))
  const [date, events] = days[i]
  const prev = days[i - 1]?.[0]
  const next = days[i + 1]?.[0]

  useEffect(() => {
    const e = p.events.find(x => x.id === p.savedId)
    if (e) setDay(listDay(e))
  }, [p.savedId])

  const forward = () => { if (next) { setTearing(date); setDay(next) } }
  const back = () => { if (prev) { setTearing(undefined); setDay(prev) } }

  if (p.adding) return <BlankLeaf {...p} />
  if (finding) return <Index events={p.events} close={() => setFinding(false)} open={d => { setTearing(undefined); setDay(d); setFinding(false) }} />

  return (
    <div className="va">
      <div className="va-top">
        <button onClick={() => setFinding(true)}>Szukaj</button>
        {date !== TODAY && <button onClick={() => { setTearing(undefined); setDay(days[0][0]) }}>Wróć do dziś</button>}
        <button className="va-add" onClick={p.openAdd}>Dodaj</button>
      </div>
      <div className="va-pad"
        onTouchStart={e => { touch.current = e.touches[0].clientX }}
        onTouchEnd={e => { const dx = e.changedTouches[0].clientX - touch.current; if (dx < -60) forward(); if (dx > 60) back() }}>
        <div className="va-binding" aria-hidden />
        {tearing && <div key={tearing} className="va-leaf va-torn" aria-hidden onAnimationEnd={() => setTearing(undefined)}><LeafHead date={tearing} /></div>}
        <section className="va-leaf" aria-live="polite">
          <LeafHead date={date} />
          <ul>
            {events.map(e => (
              <li key={e.id} className={e.cancelled ? 'off' : ''}>
                <h2>{e.title}</h2>
                <p className="va-when">{when(e)}{flags(e).map(x => <span key={x}>, {x}</span>)}</p>
                <Who e={e} />
                {e.place && <p>{e.place}</p>}
                {e.note && <p>{e.note}</p>}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="va-nav">
        <button disabled={!prev} onClick={back}>Wcześniej<small>{prev ? dayMonth(prev) : 'to pierwsza kartka'}</small></button>
        <button disabled={!next} onClick={forward}>Następna kartka<small>{next ? dayMonth(next) : 'nic więcej nie ma'}</small></button>
      </div>
    </div>
  )
}

function Who({ e }: { e: CalEvent }) {
  if (e.sharedFrom || !e.concerns.length) return <p className="va-who">{cap(who(e))}</p>
  return <p className="va-who">{e.concerns.map(id => <b key={id} style={{ color: member(id).color }}>{member(id).name}</b>)}</p>
}

function LeafHead({ date }: { date: string }) {
  return (
    <header className={isRedDay(date) ? 'va-head red' : 'va-head'}>
      <p className="va-month"><span>{cap(monthName(date))}</span><span>{year(date)}</span></p>
      <p className="va-num">{dayNum(date)}</p>
      <p className="va-day">{cap(weekday(date))}</p>
      <p className="va-rel">{relative(date)}</p>
    </header>
  )
}

function Index({ events, close, open }: { events: CalEvent[]; close: () => void; open: (day: string) => void }) {
  const [q, setQ] = useState('')
  const [person, setPerson] = useState<string>()
  const found = search(events, q, person)
  return (
    <div className="va va-index">
      <div className="va-top"><button onClick={close}>Wróć do kartki</button></div>
      <label>Czego szukasz?<input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="np. lekarz w styczniu" /></label>
      <People picked={person ? [person] : []} pick={id => setPerson(id === person ? undefined : id)} />
      <ul>
        {found.map(e => (
          <li key={e.id}>
            <button onClick={() => open(listDay(e))}>
              <span className={isRedDay(e.date) ? 'va-mini red' : 'va-mini'}><b>{dayNum(e.date)}</b>{monthName(e.date).slice(0, 3)}</span>
              <span><b>{e.title}</b><br />{cap(weekday(e.date))}, {when(e)}, {who(e)}</span>
            </button>
          </li>
        ))}
      </ul>
      {!found.length && <p>Nic takiego nie ma w kalendarzu. Spróbuj krótszego słowa.</p>}
    </div>
  )
}

function People({ picked, pick }: { picked: string[]; pick: (id: string) => void }) {
  return (
    <div className="va-people">
      {MEMBERS.map(m => (
        <button type="button" key={m.id} aria-pressed={picked.includes(m.id)} style={{ '--c': m.color } as React.CSSProperties} onClick={() => pick(m.id)}>{m.name}</button>
      ))}
    </div>
  )
}

function BlankLeaf(p: VariantProps) {
  const [d, setD] = useState(emptyDraft)
  const set = (x: Partial<typeof d>) => setD(o => ({ ...o, ...x }))
  return (
    <form className="va" onSubmit={e => { e.preventDefault(); p.save(d) }}>
      <div className="va-top"><button type="button" onClick={p.closeAdd}>Anuluj</button></div>
      <div className="va-pad">
        <div className="va-binding" aria-hidden />
        <div className="va-leaf">
          <div className="va-pick">
            <button type="button" disabled={d.date <= TODAY} onClick={() => set({ date: addDays(d.date, -1) })}>Dzień<br /> wstecz</button>
            <LeafHead date={d.date} />
            <button type="button" onClick={() => set({ date: addDays(d.date, 1) })}>Dzień<br /> dalej</button>
          </div>
          <label className="va-date">Inna data<input type="date" required min={TODAY} value={d.date} onChange={e => e.target.value && set({ date: e.target.value })} /></label>
          <label>Co zapisać?<input className="va-title" required value={d.title} onChange={e => set({ title: e.target.value })} /></label>
          <label>Godzina (puste znaczy cały dzień)<input type="time" value={d.time ?? ''} onChange={e => set({ time: e.target.value || undefined })} /></label>
          <p>Kogo dotyczy? {!d.concerns.length && <b>Cała rodzina</b>}</p>
          <People picked={d.concerns} pick={id => set({ concerns: toggle(d.concerns, id) })} />
          <Extras d={d} set={set} />
        </div>
      </div>
      <div className="va-nav"><button className="va-save" disabled={!d.title.trim()}>Zapisz na kartce</button></div>
    </form>
  )
}
