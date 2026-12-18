import type { MyFamily } from './api'
import { LogOutButton } from './LogOutButton'

export function CalendarScreen({ families }: { families: MyFamily[] }) {
  return (
    <main className="calendar">
      <header>
        <h1>{families.map((family) => family.name).join(', ')}</h1>
        <LogOutButton />
      </header>
      <section className="empty">
        <h2>Dodajcie pierwsze wydarzenie</h2>
        <p>Wizyta u lekarza, urodziny, zajęcia dzieci. Tu każdy z rodziny sprawdzi, co i kiedy.</p>
      </section>
    </main>
  )
}
