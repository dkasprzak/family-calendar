# Family Calendar

Wspólny kalendarz rodziny. Pojęcia opisuje `GLOSSARY.md`, wygląd `DESIGN.md`, decyzje `docs/adr/`.

## Uruchomienie

Potrzebny jest Docker.

```
docker compose up --build
```

- Aplikacja: http://localhost:8080
- Wysłane e-maile, w tym kody logowania: http://localhost:8025

Dane zostają między uruchomieniami. `docker compose down --volumes` usuwa je razem z bazą.

### Na telefonie w tej samej sieci

Podaj adres komputera, żeby linki w e-mailach działały też na telefonie:

```
PUBLIC_URL=http://192.168.1.10:8080 docker compose up --build        # bash
$env:PUBLIC_URL="http://192.168.1.10:8080"; docker compose up --build  # PowerShell
```

## Praca nad kodem

Potrzebne są też .NET SDK 10 i Node.js 24. Każde polecenie w osobnym terminalu:

```
docker compose up db mail
dotnet run --project src/FamilyCalendar.Api
cd src/FamilyCalendar.Web && npm install && npm run dev
```

Aplikacja działa wtedy pod http://localhost:5173 i odświeża się po zmianach.

Zmiana modelu bazy wymaga migracji, którą aplikacja wykona przy starcie:

```
dotnet tool restore
dotnet ef migrations add <Nazwa> --project src/FamilyCalendar.Api --output-dir Data/Migrations
```

## Testy

```
dotnet test                                    # API; wymaga działającego Dockera
cd src/FamilyCalendar.Web
npx playwright install chromium                # tylko za pierwszym razem
npm test                                       # interfejs
```

Testujemy na dwóch granicach:

- **`tests/FamilyCalendar.Api.Tests`**: API przez HTTP na prawdziwym PostgreSQL. `TestApp` to cała aplikacja z własną bazą, a podstawione są tylko zegar (`Clock`) i poczta (`Emails`). `TestDevice` to jedno urządzenie z własnymi cookies. Wzór: `LoginTests.cs`.
- **`src/FamilyCalendar.Web/test`**: cały interfejs w prawdziwej przeglądarce. API zastępuje `fakeApi.ts`. Wzór: `login.test.tsx`. Nowy ekran dopisz też do `layout.test.tsx`, który pilnuje szerokości 360 px, celów dotyku i czterech rozmiarów tekstu.

Połączenia frontendu z API nie sprawdza żaden test, więc po zmianie w interfejsie sprawdź je ręcznie na telefonie.

## Konfiguracja na serwerze

| Zmienna | Znaczenie |
|---|---|
| `ConnectionStrings__Database` | Połączenie z PostgreSQL |
| `App__PublicUrl` | Adres aplikacji, używany w linkach z e-maili |
| `Smtp__Host`, `Smtp__Port`, `Smtp__Username`, `Smtp__Password`, `Smtp__From` | Wysyłka poczty; domyślnie port 587 z obowiązkowym STARTTLS |
| `Login__RequestsPerNetwork` | Limit prób logowania z jednego adresu IP na 10 minut, domyślnie 60 |

Poza środowiskiem `Development` cookie sesji działa tylko przez HTTPS. Za reverse proxy limit na IP wymaga przekazania adresu klienta (`ASPNETCORE_FORWARDEDHEADERS_ENABLED=true`), inaczej wszyscy dzielą jeden limit.
