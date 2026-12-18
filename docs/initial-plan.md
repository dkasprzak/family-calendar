# Rodzinny kalendarz: stack, workflow i ścieżka przez skille

## Context

Problem: ktoś z rodziny pyta na czacie „którego i o której jest ta wizyta w styczniu?”. Informacja istnieje, ale nie ma jednego miejsca, w którym cała rodzina ją znajdzie.
Cel: wspólny kalendarz rodziny (wiele kont w jednej rodzinie), nastawiony na telefon. Najpierw web (PWA), natywna apka później. UI ma mieć własny charakter, a nie wyglądać jak typowy AI slop.
Stan: `E:\family-calendar` jest pusty, nie ma jeszcze gita. Zaczynamy od zera.

**Skala:** apka nie tylko dla jednej rodziny, ale też dla znajomych rodzin z polecenia (kilkanaście–kilkadziesiąt rodzin, za darmo). Bez billingu i sklepów na start, ale model danych od pierwszego dnia multi-tenant, żeby nie zamykać drogi do publicznego produktu.

---

## 0. Multi-tenancy (od T1, nie później)

- **Rodzina = granica widoczności, ale wydarzenie nie jest zamknięte w jednej rodzinie.** Przykład: urodziny dziecka mają być widoczne i w rodzinie A, i w rodzinie B.
  - `Event` ma **rodzinę-właściciela** (`OwnerFamilyId`, w niej wydarzenie powstało, ona nim zarządza) oraz autora (`CreatedByUserId`).
  - `EventShare` (EventId + FamilyId) to lista rodzin, którym wydarzenie udostępniono. Udostępniać można tylko rodzinom, do których autor sam należy.
  - Pozostałe tabele (`Invite`, `FamilyMember`, `Membership`) mają zwykłe `FamilyId`.
  - Do rozstrzygnięcia w grillowaniu: czy członkowie rodziny, której udostępniono wydarzenie, mogą je edytować, czy tylko widzą; co się dzieje, gdy autor odejdzie z rodziny.
- **Użytkownik ≠ członek.** `User` (konto) ↔ `Membership` (User + Family + rola: `Owner`/`Member`) ↔ `Family`. Jedna osoba może być w kilku rodzinach (np. rodzina A + rodzina B).
- **Agenda domyślnie łączy wszystkie moje rodziny**, a wydarzenie udostępnione kilku rodzinom pokazuje się raz. Filtry „rodzina” i „kogo dotyczy” tylko zawężają widok. Jedna osoba nie przełącza się jak między workspace'ami, bo przecież chce zobaczyć cały swój tydzień.
- **Osoby bez konta:** `FamilyMember` może istnieć bez `User` (dziecko, osoba bez smartfona), żeby dało się dodać „wizyta: dziecko, pediatra”. Konto można podpiąć później.
- **Izolacja danych:** jedna reguła widoczności w jednym miejscu. Wydarzenie jest widoczne, jeśli `OwnerFamilyId` ∈ moje rodziny **lub** istnieje `EventShare` do którejś z moich rodzin. Regułę realizuje EF Core global query filter oparty na zbiorze `FamilyId` bieżącego użytkownika (z membership), zapisy sprawdza authorization policy. Testy integracyjne obowiązkowe przy każdym tickecie: „rodzina A nie widzi danych B” oraz „wydarzenie udostępnione A+B widzą obie, C nie widzi”.
- **Samoobsługowa rejestracja:** każdy może założyć rodzinę i zapraszać linkiem. Nie potrzebuje do tego Ciebie jako admina.
- **RODO na poziomie „znajomi”:** wizyty lekarskie to dane o zdrowiu (art. 9). Minimum to: krótka polityka prywatności, eksport i usunięcie konta lub rodziny, hosting w UE, HTTPS, backup bazy, brak trackerów. Pole notatki jest opcjonalne, a w UI pada zachęta, żeby nie wpisywać diagnoz.
- **Hosting:** jeden kontener + Postgres w regionie UE w zupełności wystarczy na tę skalę. Na kilkadziesiąt rodzin nie ma potrzeby skalowania poziomego.

## 0b. Koszty: cel 0 zł

| Element | Darmowo | Uwagi |
|---|---|---|
| Serwer (API + front + Postgres) | **Oracle Cloud Always Free**: VM ARM w regionie Frankfurt, Docker Compose (API + Postgres + Caddy z auto-HTTPS) | Działa non stop, bez usypiania, dane w UE. Przy rejestracji wymaga karty (weryfikacja, bez obciążenia). Wymaga trochę administracji: aktualizacje, backup. |
| Backup bazy | `pg_dump` z crona → Cloudflare R2 / Backblaze B2 (darmowe limity) | Przy danych o zdrowiu backup jest obowiązkowy. |
| Domena | Darmowa subdomena (DuckDNS) albo własna `.pl`/`.app` | Własna domena to jedyny sensowny koszt, kilkadziesiąt zł/rok. Opcjonalna. |
| E-mail (zaproszenia, przypomnienia) | Brevo / Resend, darmowe limity | Przy tej skali w zupełności wystarczy. |
| Web Push | Darmowe (VAPID, serwery push przeglądarek) | — |
| CI/CD | GitHub Actions (build obrazu → deploy przez SSH) | — |
| Natywna apka | **PWA = 0 zł** | Apple Developer kosztuje 99 USD/rok, Google Play 25 USD jednorazowo. To kolejny argument za PWA + ICS na start. |

**Plan B** (bez administrowania VM): Render/Koyeb (free web service) + Neon (free Postgres, Frankfurt) + cron-job.org. Free web service usypia się po bezczynności, dlatego:
- **Przypomnienia projektujemy niezależnie od hostingu.** Robi to idempotentny endpoint `POST /internal/jobs/dispatch-reminders` (zabezpieczony sekretem), wołany co 5–10 min przez zewnętrzny cron (cron-job.org / GitHub Actions schedule). Na VM woła go lokalny cron. Ten sam kod działa wszędzie i nie trzeba trzymać `BackgroundService` przy życiu.

⚠ Warunki free tierów się zmieniają. Zweryfikujemy je przy tickecie deployu (osobny krok `/wizard`: założenie kont, sekrety, DNS).

## 1. Rekomendowany stack

| Warstwa | Wybór | Dlaczego |
|---|---|---|
| Backend | **.NET 10 (LTS) Minimal API + EF Core** | Znasz to. FastAPI nie daje tu nic, czego .NET nie ma, a czas nauki lepiej wydać na frontend. |
| Baza | **PostgreSQL** (lokalnie Docker, w chmurze Neon/Azure) | Darmowy hosting, dobra obsługa `timestamptz`. T-SQL przeniesiesz bez bólu. Jeśli wolisz, Azure SQL też zadziała. |
| Auth | ASP.NET Core Identity (cookie) + **zaproszenie do rodziny linkiem** | Zaproszona osoba klika link i jest w rodzinie, bez wpisywania kodów. |
| Frontend | **React + Vite + TypeScript, PWA**, TanStack Query | To najlepsza droga do natywnej apki później: Capacitor (owinięcie PWA) albo Expo, przy tych samych typach i kliencie API. |
| Przypomnienia | Idempotentny endpoint dispatch wołany cronem (zob. 0b) + **Web Push (VAPID)** + e-mail jako zapas | Na iOS web push działa tylko po „Dodaj do ekranu głównego”, więc e-mail zostaje jako zapas. |
| **Kanał ICS** | Prywatny URL `webcal://` per osoba | **Killer feature MVP:** użytkownik subskrybuje go raz w kalendarzu iPhone'a lub Google i widzi wydarzenia w aplikacji, której już używa. Rozwiązuje problem nawet wtedy, gdy nie otwiera naszej apki. |
| Hosting | Jeden kontener (API serwuje też statyczny frontend) na darmowym VM Oracle (zob. 0b) | Jeden deploy, ta sama domena, brak problemów z CORS i cookie, 0 zł. |

Natywna apka (etap 2): najpierw **Capacitor** (tani, natywny push na iOS), Expo dopiero wtedy, gdy PWA naprawdę przestanie wystarczać.

## 2. Workflow działania aplikacji (MVP)

1. **Ty zakładasz rodzinę** i wysyłasz linki zaproszenia.
2. **Zaproszona osoba klika link**, zakłada konto (albo loguje się Google) i dostaje propozycję dodania apki do ekranu głównego i/lub subskrypcji kalendarza (ICS).
3. **Ktoś dodaje wydarzenie**: tytuł, data/godzina, miejsce, *kogo dotyczy*, opcjonalnie notatka („skierowanie w szufladzie”). Szybkie wpisanie na telefonie to priorytet: duży przycisk „+”, rozsądne domyślne wartości.
4. **Widok domyślny to Agenda**, czyli lista „Dziś / Ten tydzień / Później” z filtrem „kogo dotyczy”, a nie siatka miesiąca. Odpowiedź na „kiedy mam lekarza” trwa ≤ 10 s.
5. **Przypomnienia**: push lub e-mail dzień wcześniej i X godzin wcześniej, do osoby, której wydarzenie dotyczy (i opcjonalnie do opiekuna, np. kierowcy).
6. **Urodziny i imieniny** jako wydarzenia cykliczne (raz w roku).

Rozstrzygniemy to w grillowaniu, nie teraz: prywatne wydarzenia, jedna osoba w kilku rodzinach, kto może edytować cudze wydarzenia, cykliczność poza rocznicami, strefy czasowe.

## 3. Workflow budowy: ścieżka przez skille (main flow)

To **nie** jest robota na `/wayfinder`: MVP mieści się w głowie i w jednej sesji grillowania. Idziemy głównym torem:

0. **Przygotowanie**: `git init`, potem **`/setup-matt-pocock-skills`** (tracker: GitHub Issues).
1. **`/grill-with-docs`**: przesłuchanie o domenie i zakresie MVP. Efekt: `GLOSSARY.md` (Rodzina, Członek, Wydarzenie, „dotyczy” vs „uczestniczy”, Przypomnienie) i ADR-y (stack, auth, PWA + ICS).
2. **Detour UI → `/prototype` (gałąź UI)**: 3–4 radykalnie różne warianty ekranów *Agenda* i *Dodaj wizytę*, przełączane parametrem URL. **Testujesz na telefonie docelowego użytkownika**, a on wybiera. Kierunek wizualny ustalamy skillem **`/impeccable`**, który zapisze `DESIGN.md`. Na koniec `/handoff` w obie strony, jeśli prototyp żyje w osobnym katalogu.
3. **`/to-spec` → `/to-tickets`**: tickety typu tracer bullet z zależnościami, np.:
   - T1 walking skeleton: rejestracja → załóż rodzinę → dodaj wydarzenie → agenda (end-to-end, z izolacją tenantów i testem A≠B, wdrożone)
   - T2 zaproszenie linkiem
   - T3 kanał ICS
   - T4 PWA install + Web Push + przypomnienia e-mail
   - T5 wydarzenia cykliczne (urodziny)
   - T6 wiele rodzin na koncie, połączona agenda + filtr rodziny
   - T6b udostępnianie wydarzenia kilku rodzinom (`EventShare`), np. urodziny dziecka
   - T8 ustawienia wyglądu: rozmiar czcionki
   - T7 RODO minimum: eksport i usunięcie danych, polityka prywatności
   *Kroki 1–3 robimy w jednym oknie kontekstu, bez `/clear`.*
4. **`/implement` per ticket**, z `/clear` między ticketami. W środku: **`/tdd`** (xUnit + Testcontainers dla API, Vitest dla frontu) i **`/code-review`**.
5. **`/retro`** po każdym większym kawałku, w tej samej sesji.

## 4. Jak uniknąć AI slopu (zasady, które wejdą do DESIGN.md)

- **Jedna metafora zamiast generycznego dashboardu**, np. „kartka z kalendarza na lodówce”: papierowa faktura, wyraźna typografia dat, odręczny akcent dla „kogo dotyczy”.
- Zakaz: fioletowych gradientów, siatek kart z emoji, „Welcome back 👋”, glassmorphismu i domyślnego wyglądu shadcn.
- **Rozmiar czcionki ustawia użytkownik**: przełącznik „Mała / Standardowa / Duża / Bardzo duża” w ustawieniach, zapisany per konto, więc działa na każdym urządzeniu. Cały layout liczy się w `rem` od jednej zmiennej `--font-scale`. Domyślnie apka respektuje systemowy rozmiar tekstu telefonu: jedna osoba ustawi mniejszą, inna większą. Stałe zasady: wysoki kontrast, cele dotyku ≥ 48 px, zero ikon bez podpisu. Layout testujemy przy skrajnych rozmiarach.
- Kolor = osoba (każdy członek rodziny ma swój), a nie dekoracja.
- Mocki z prawdziwą treścią po polsku („Dr Nowak, kardiolog, ul. Lipowa 3”), nigdy lorem ipsum.
- Weryfikacja: `/impeccable` w trybie critique przed zamknięciem ticketu UI.

## 5. Weryfikacja

- Po T1: apka działa na telefonie (LAN lub tunel), wszystkie testy `dotnet test` i `vitest` są zielone.
- **Test użytkownika (kryterium sukcesu):** nietechniczna osoba sama dodaje wizytę, a potem na pytanie „kiedy masz lekarza?” znajduje odpowiedź w ≤ 10 s, w apce albo w swoim kalendarzu przez ICS.
- **Test współdzielenia:** dodajesz urodziny dziecka i udostępniasz je rodzinom A i B. Widzą je członkowie obu rodzin, w Twojej agendzie pojawiają się raz, a trzecia rodzina ich nie widzi.
- **Test czcionki:** przy „Mała” i „Bardzo duża” agenda i formularz nie łamią się na telefonie 360 px.
- **Test drugiej rodziny:** znajoma rodzina zakłada się sama z linku, bez Twojej pomocy, i nie widzi niczego z Twojej rodziny (test integracyjny + ręczny).
- Po T4: przypomnienie przychodzi na iPhone'a (po instalacji PWA) i na e-mail.

## Następny krok po akceptacji

`git init` → `/setup-matt-pocock-skills` → `/grill-with-docs` z tym planem jako punktem wyjścia.
