// Zdanie: the screen is a question, the biggest thing on it is the answer.
// Adding = completing one sentence.
import { useEffect, useState } from 'react'
import { Extras } from '../Extras'
import {
  MEMBERS, TODAY, cap, dayMonth, emptyDraft, flags, member, relative, search, toggle, weekday, who,
  type CalEvent, type Draft, type VariantProps,
} from '../data'
import './VariantB.css'

const span = (e: CalEvent) => (e.endDate ? `do ${dayMonth(e.endDate)}` : e.time ? `o ${e.time}` : 'cały dzień')

export function VariantB(p: VariantProps) {
  const [q, setQ] = useState('')
  const [person, setPerson] = useState('')
  const [top, setTop] = useState<string>()
  useEffect(() => { if (p.savedId) { setQ(''); setPerson(''); setTop(p.savedId) } }, [p.savedId])
  if (p.adding) return <Sentence {...p} />

  const found = search(p.events, q, person || undefined)
  const answer = found.find(e => e.id === top) ?? found.find(e => !e.cancelled) ?? found[0]
  const rest = found.filter(e => e !== answer)
  const ask = (x: string) => { setQ(x); setTop(undefined) }

  return (
    <div className="vb">
      <h1 className="vb-q">
        Kiedy{' '}
        <select aria-label="Kto" value={person} onChange={e => { setPerson(e.target.value); setTop(undefined) }}>
          <option value="">ktoś z nas</option>
          {MEMBERS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>{' '}
        ma{' '}
        <input aria-label="Co" type="search" value={q} onChange={e => ask(e.target.value)} placeholder="cokolwiek" />?
      </h1>
      <div className="vb-hints">
        {['lekarz', 'lekarz w styczniu', 'basen', 'urodziny'].map(x => (
          <button key={x} aria-pressed={q === x} onClick={() => ask(q === x ? '' : x)}>{x}</button>
        ))}
      </div>

      {answer ? (
        <section className={answer.cancelled ? 'vb-a off' : 'vb-a'} aria-live="polite">
          <p className="vb-date">{answer.date <= TODAY ? 'Dziś' : cap(weekday(answer.date))},<br />{dayMonth(answer.date)}</p>
          <p className="vb-time">{span(answer)}{answer.date > TODAY && <span>{relative(answer.date)}</span>}</p>
          <h2>{answer.title}</h2>
          <p><Who e={answer} />{flags(answer).map(x => `, ${x}`)}</p>
          {answer.place && <p>{answer.place}</p>}
          {answer.note && <p>{answer.note}</p>}
        </section>
      ) : (
        <section className="vb-a"><p className="vb-date">Nie ma tego w kalendarzu.</p><p>Wpisz krótsze słowo albo dodaj to wydarzenie.</p></section>
      )}

      {rest.length > 0 && <h3>A potem</h3>}
      <ul className="vb-rest">
        {rest.map(e => (
          <li key={e.id}>
            <button className={e.cancelled ? 'off' : ''} onClick={() => { setTop(e.id); document.querySelector('.stage')?.scrollTo({ top: 0, behavior: 'smooth' }) }}>
              <b>{cap(weekday(e.date))}, {dayMonth(e.date)}, {span(e)}</b>
              <span className="t">{e.title}</span>{' '}<span>(<Who e={e} />{e.cancelled && ', odwołane'})</span>
            </button>
          </li>
        ))}
      </ul>
      <button className="vb-main" onClick={p.openAdd}>Dopisz coś</button>
    </div>
  )
}

function Who({ e }: { e: CalEvent }) {
  if (e.sharedFrom || !e.concerns.length) return <>{who(e)}</>
  return <>{e.concerns.map((id, i) => <span key={id}>{i > 0 && ', '}<b style={{ color: member(id).color }}>{member(id).name}</b></span>)}</>
}

function Sentence(p: VariantProps) {
  const [d, setD] = useState<Draft>(emptyDraft)
  const [choosing, setChoosing] = useState(false)
  const set = (x: Partial<Draft>) => setD(o => ({ ...o, ...x }))
  const names = d.concerns.map(id => member(id).name)
  const subject = names.length ? names.join(' i ') : 'Cała rodzina'
  return (
    <form className="vb" onSubmit={e => { e.preventDefault(); p.save(d) }}>
      <button type="button" className="vb-back" onClick={p.closeAdd}>Anuluj</button>
      <div className="vb-q vb-write">
        <button type="button" className="blank" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>{subject}</button>{' '}
        {names.length > 1 ? 'mają' : 'ma'}
        {choosing && (
          <div className="vb-who">
            {MEMBERS.map(m => (
              <label key={m.id}><input type="checkbox" checked={d.concerns.includes(m.id)} onChange={() => set({ concerns: toggle(d.concerns, m.id) })} />{m.name}</label>
            ))}
            <button type="button" onClick={() => setChoosing(false)}>Gotowe</button>
          </div>
        )}
        <input aria-label="Co" required value={d.title} onChange={e => set({ title: e.target.value })} placeholder="co?" />
        <span className="vb-row">w dniu <input aria-label="Dzień" type="date" required min={TODAY} value={d.date} onChange={e => e.target.value && set({ date: e.target.value })} /></span>
        <span className="vb-echo">czyli {weekday(d.date)}, {relative(d.date)}</span>
        <span className="vb-row">o godzinie <input aria-label="Godzina" type="time" value={d.time ?? ''} onChange={e => set({ time: e.target.value || undefined })} /></span>
        <span className="vb-echo">{d.time ? '' : 'bez godziny, czyli cały dzień'}</span>
        <span className="vb-row">miejsce: <input aria-label="Miejsce" value={d.place ?? ''} onChange={e => set({ place: e.target.value })} placeholder="niekonieczne" /></span>
      </div>
      <Extras d={d} set={set} place={false} />
      <button className="vb-main" disabled={!d.title.trim()}>Zapisz</button>
    </form>
  )
}
