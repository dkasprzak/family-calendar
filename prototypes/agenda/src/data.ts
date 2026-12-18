// PROTOTYPE - fake data, in memory only. "Today" is frozen so every review sees the same agenda.
export const TODAY = '2026-12-18'

export type Member = { id: string; name: string; color: string }
export const MEMBERS: Member[] = [
  { id: 'anna', name: 'Anna', color: '#B8245A' },
  { id: 'marek', name: 'Marek', color: '#1F5FBF' },
  { id: 'hania', name: 'Hania', color: '#984A00' },
  { id: 'tymek', name: 'Tymek', color: '#1C7C42' },
  { id: 'krysia', name: 'Krysia', color: '#6B3FA0' },
]
export const member = (id: string) => MEMBERS.find(m => m.id === id)!

export type CalEvent = {
  id: string
  title: string
  date: string
  endDate?: string
  time?: string
  concerns: string[] // empty = whole family
  place?: string
  note?: string
  cancelled?: boolean
  repeat?: 'weekly' | 'yearly'
  private?: boolean
  sharedFrom?: string // another family: title and date only (ADR-0001)
}

const swim = (id: string, date: string, cancelled = false): CalEvent => ({
  id, date, cancelled, title: 'Basen', time: '17:00', concerns: ['tymek'], place: 'Pływalnia Delfin', repeat: 'weekly',
})

// The signed-in person is Marek.
export const EVENTS: CalEvent[] = [
  { id: 'p1', title: 'Szczepienie', date: '2026-12-09', time: '12:30', concerns: ['hania'], place: 'Przychodnia, ul. Polna 8' },
  swim('s0', '2026-12-15'),
  { id: 'e1', title: 'Wywiadówka', date: '2026-12-18', time: '17:45', concerns: ['anna'], place: 'Szkoła nr 4, sala 12' },
  { id: 'e2', title: 'Pieczenie pierników', date: '2026-12-19', concerns: [] },
  { id: 'e3', title: 'Badanie krwi', date: '2026-12-21', time: '8:15', concerns: ['krysia'], place: 'Przychodnia, ul. Polna 8', note: 'Na czczo, zabrać dowód.' },
  swim('s1', '2026-12-22'),
  { id: 'e4', title: 'Przegląd auta', date: '2026-12-23', time: '9:00', concerns: ['marek'], place: 'Warsztat na Torowej' },
  { id: 'e5', title: 'Wigilia u Krysi', date: '2026-12-24', time: '17:00', concerns: [], note: 'Przywozimy barszcz i krzesła.' },
  { id: 'e6', title: 'Narty w Szczyrku', date: '2026-12-27', endDate: '2027-01-02', concerns: ['anna', 'marek', 'hania', 'tymek'], place: 'Pensjonat Pod Skrzycznem' },
  swim('s2', '2026-12-29', true),
  swim('s3', '2027-01-05'),
  { id: 'e7', title: 'Urodziny Leona', date: '2027-01-06', concerns: [], sharedFrom: 'Zielińscy' },
  { id: 'e8', title: 'Kardiolog, dr Nowak', date: '2027-01-12', time: '10:20', concerns: ['krysia'], place: 'ul. Lipowa 3, gabinet 7', note: 'Skierowanie jest w szufladzie.' },
  swim('s4', '2027-01-12'),
  { id: 'e9', title: 'Ortodonta', date: '2027-01-14', time: '15:40', concerns: ['hania'], place: 'ul. Kwiatowa 21' },
  swim('s5', '2027-01-19'),
  { id: 'e10', title: 'Występ na Dzień Babci', date: '2027-01-21', time: '10:00', concerns: ['tymek', 'krysia'], place: 'Przedszkole Słoneczko' },
  { id: 'e11', title: 'Odebrać prezent dla Anny', date: '2027-01-29', time: '16:00', concerns: ['marek'], private: true },
  { id: 'e12', title: 'Urodziny Hani, kończy 12 lat', date: '2027-02-02', concerns: ['hania'], repeat: 'yearly' },
  { id: 'e13', title: 'Dentysta', date: '2027-03-10', time: '18:30', concerns: ['marek'], place: 'ul. Długa 14' },
]

// ---- dates
const at = (iso: string) => new Date(iso + 'T12:00:00')
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const addDays = (s: string, n: number) => { const d = at(s); d.setDate(d.getDate() + n); return iso(d) }
export const daysFrom = (a: string, b: string) => Math.round((at(b).getTime() - at(a).getTime()) / 864e5)
const f = (o: Intl.DateTimeFormatOptions) => { const x = new Intl.DateTimeFormat('pl-PL', o); return (s: string) => x.format(at(s)) }
export const weekday = f({ weekday: 'long' })
export const weekdayShort = f({ weekday: 'short' })
export const dayMonth = f({ day: 'numeric', month: 'long' })
export const monthName = f({ month: 'long' })
export const dayNum = (s: string) => at(s).getDate()
export const year = (s: string) => at(s).getFullYear()
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
export function relative(s: string) {
  const n = daysFrom(TODAY, s)
  if (n < 0) return n === -1 ? 'wczoraj' : `${-n} dni temu`
  return n === 0 ? 'dziś' : n === 1 ? 'jutro' : n === 2 ? 'pojutrze' : `za ${n} dni`
}
const HOLIDAYS = ['2026-12-24', '2026-12-25', '2026-12-26', '2027-01-01', '2027-01-06']
export const isRedDay = (s: string) => at(s).getDay() === 0 || HOLIDAYS.includes(s)

// ---- events
/** Day an event is listed under: an ongoing multi-day event sits under today. */
export const listDay = (e: CalEvent) => (e.date < TODAY && (e.endDate ?? e.date) >= TODAY ? TODAY : e.date)
const sortKey = (e: CalEvent) => listDay(e) + (e.time ?? '0').padStart(5, '0')
export const sorted = (es: CalEvent[]) =>
  es.filter(e => (e.endDate ?? e.date) >= TODAY).sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
export function byDay(es: CalEvent[]): [string, CalEvent[]][] {
  const m = new Map<string, CalEvent[]>()
  for (const e of sorted(es)) m.set(listDay(e), [...(m.get(listDay(e)) ?? []), e])
  return [...m]
}
export const who = (e: CalEvent) =>
  e.sharedFrom ? `udostępnione, ${e.sharedFrom}` : e.concerns.length ? e.concerns.map(id => member(id).name).join(', ') : 'cała rodzina'
export const when = (e: CalEvent) => (e.endDate ? `do ${dayMonth(e.endDate)}` : e.time ?? 'cały dzień')
export const flags = (e: CalEvent) =>
  [e.cancelled && 'odwołane', e.private && 'tylko dla mnie', e.repeat === 'weekly' && 'co tydzień', e.repeat === 'yearly' && 'co rok'].filter(Boolean) as string[]
export const concernsPerson = (e: CalEvent, id: string) => !e.sharedFrom && (e.concerns.length === 0 || e.concerns.includes(id))

// ---- search. Understands months and "lekarz", because nobody types "kardiolog" when they mean a doctor.
const plain = (s: string) => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const DOCTOR = ['kardiolog', 'ortodonta', 'dentysta', 'pediatra', 'okulist', 'laryngolog', 'ginekolog', 'internist', 'dermatolog', 'neurolog', 'ortoped', 'chirurg', 'urolog', 'przychodni', 'badanie', 'dr ']
const MONTHS = ['stycz', 'lut', 'mar', 'kwie', 'maj', 'czerw', 'lip', 'sierp', 'wrzes', 'pazdz', 'listop', 'grud']
export function search(es: CalEvent[], query: string, person?: string) {
  const words = plain(query).split(/[\s,?]+/).filter(w => w.length > 2 && !['kiedy', 'mam', 'jest'].includes(w))
  return sorted(es).filter(e => {
    if (person && !concernsPerson(e, person)) return false
    const text = plain(`${e.title} ${e.place ?? ''} ${who(e)}`)
    return words.every(w => {
      if (text.includes(w)) return true
      if (w.startsWith('lekarz')) return DOCTOR.some(d => text.includes(d))
      const month = MONTHS.findIndex(m => w.startsWith(m) && w.length > 3)
      return month >= 0 && at(e.date).getMonth() === month
    })
  })
}

// ---- adding
export type Draft = Omit<CalEvent, 'id'>
export const emptyDraft = (): Draft => ({ title: '', date: addDays(TODAY, 1), concerns: [] })
export const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id])

export type VariantProps = {
  events: CalEvent[]
  adding: boolean
  openAdd: () => void
  closeAdd: () => void
  save: (d: Draft) => void
  savedId?: string
}
