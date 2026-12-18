// PROTOTYPE - throwaway. Six variants of Agenda + "Dodaj wydarzenie", switchable via ?variant=A..F
// (&screen=add opens the form, &font=0..3 sets the text size). Nothing is saved; reload resets.
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/besley'
import '@fontsource/andika/400.css'
import '@fontsource/andika/700.css'
import '@fontsource-variable/sofia-sans-semi-condensed'
import '@fontsource-variable/overpass'
import '@fontsource-variable/ysabeau-office'
import '@fontsource-variable/roboto'
import './base.css'
import { EVENTS, addDays, type CalEvent, type Draft } from './data'
import { FONT_SIZES, PrototypeSwitcher } from './PrototypeSwitcher'
import { VariantA } from './variants/VariantA'
import { VariantB } from './variants/VariantB'
import { VariantC } from './variants/VariantC'
import { VariantD } from './variants/VariantD'
import { VariantE } from './variants/VariantE'
import { VariantF } from './variants/VariantF'

const VARIANTS = [
  { key: 'A', name: 'Zdzierak', View: VariantA },
  { key: 'B', name: 'Zdanie', View: VariantB },
  { key: 'C', name: 'Odjazdy', View: VariantC },
  { key: 'D', name: 'Linie', View: VariantD },
  { key: 'E', name: 'Kalendarz', View: VariantE },
  { key: 'F', name: 'Klasyczny', View: VariantF },
]

function App() {
  const [params, setParams] = useState(() => new URLSearchParams(location.search))
  const [events, setEvents] = useState(EVENTS)
  const [saved, setSaved] = useState<CalEvent>()

  useEffect(() => {
    const sync = () => setParams(new URLSearchParams(location.search))
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])
  useEffect(() => {
    if (!saved) return
    const t = setTimeout(() => setSaved(undefined), 4000)
    return () => clearTimeout(t)
  }, [saved])

  const go = (patch: Record<string, string | null>, push = false) => {
    const next = new URLSearchParams(location.search)
    for (const [k, v] of Object.entries(patch)) v === null ? next.delete(k) : next.set(k, v)
    history[push ? 'pushState' : 'replaceState'](null, '', `?${next}`)
    setParams(next)
  }

  const current = VARIANTS.find(v => v.key === params.get('variant')?.toUpperCase()) ?? VARIANTS[0]
  const font = Math.min(3, Math.max(0, Number(params.get('font') ?? 1) || 0))
  useEffect(() => { document.documentElement.style.fontSize = `${FONT_SIZES[font][1] * 100}%` }, [font])

  const save = (d: Draft) => {
    const id = `new-${Date.now()}`
    const first = { ...d, id, title: d.title.trim() }
    const copies = d.repeat === 'weekly' ? Array.from({ length: 8 }, (_, i) => ({ ...first, id: `${id}-${i + 1}`, date: addDays(d.date, 7 * (i + 1)) })) : []
    setEvents(es => [...es, first, ...copies])
    setSaved(first)
    go({ screen: null })
  }

  return (
    <>
      <div className="stage" key={current.key}>
        <current.View
          events={events}
          adding={params.get('screen') === 'add'}
          openAdd={() => go({ screen: 'add' }, true)}
          closeAdd={() => go({ screen: null })}
          save={save}
          savedId={saved?.id}
        />
      </div>
      <div className="proto-toast" role="status">{saved && `Zapisano: ${saved.title}`}</div>
      <PrototypeSwitcher
        variants={VARIANTS} current={current.key} onChange={key => go({ variant: key })}
        font={font} onFont={i => go({ font: String(i) })}
      />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
