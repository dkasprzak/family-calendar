import type { Draft } from './data'

/** Rarely used fields. Shared on purpose: the variants compete on everything above this. */
export function Extras({ d, set, place = true }: { d: Draft; set: (p: Partial<Draft>) => void; place?: boolean }) {
  return (
    <details className="extras">
      <summary>Więcej: {place && 'miejsce, '}notatka, powtarzanie</summary>
      {place && <label>Miejsce<input value={d.place ?? ''} onChange={e => set({ place: e.target.value })} /></label>}
      <label>Notatka<input value={d.note ?? ''} onChange={e => set({ note: e.target.value })} /></label>
      <label>Powtarzanie
        <select value={d.repeat ?? ''} onChange={e => set({ repeat: (e.target.value || undefined) as Draft['repeat'] })}>
          <option value="">Nie powtarza się</option>
          <option value="weekly">Co tydzień</option>
          <option value="yearly">Co rok</option>
        </select>
      </label>
      <label className="check">
        <input type="checkbox" checked={!!d.private} onChange={e => set({ private: e.target.checked })} />
        Tylko dla mnie
      </label>
    </details>
  )
}
