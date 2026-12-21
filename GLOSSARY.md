# Family Calendar

Wspólny kalendarz rodziny: jedno miejsce, w którym każdy znajdzie, co, kiedy i kogo dotyczy. Hasła są po angielsku (jak w kodzie), w nawiasie nazwa używana w UI.

## Language

### Ludzie

**Family** (Rodzina):
Grupa Memberów, która prowadzi wspólny kalendarz i wyznacza granicę widoczności wydarzeń.
_Avoid_: Workspace, tenant, group, household

**Account** (Konto):
Tożsamość, którą ktoś loguje się do aplikacji; może być podpięta do Memberów w wielu Family.
_Avoid_: User, profile

**Member** (Członek):
Osoba w jednej konkretnej Family, z Account lub bez. Ta sama osoba w dwóch Family to dwóch Memberów.
_Avoid_: Membership, FamilyMember, user, participant

**Owner** (Właściciel):
Rola Membera, który zarządza Family: jej Memberami, zaproszeniami i wszystkimi Eventami poza Private Eventami. Family ma co najmniej jednego Ownera.
_Avoid_: Admin

**Former Member** (Były członek):
Member, który odszedł z Family lub został z niej usunięty; nie ma dostępu, ale pozostaje w jej historii.
_Avoid_: Deleted member, inactive user

**Invite** (Zaproszenie):
Jednorazowa, wygasająca możliwość podpięcia Account do jednego, wskazanego Membera.
_Avoid_: Join link, family code

### Wydarzenia

**Event** (Wydarzenie):
Wpis w kalendarzu należący do Family, w której powstał. Ma godzinę rozpoczęcia (z opcjonalnym końcem), trwa cały dzień albo kilka dni.
_Avoid_: Appointment, entry, meeting

**Author** (Autor):
Osoba, która utworzyła Event.
_Avoid_: Creator, organizer

**Concerns** (Dotyczy):
Wskazanie Memberów, których Event jest sprawą; brak wskazania oznacza całą Family.
_Avoid_: Participants, attendees, guests

**Private Event** (Tylko dla mnie):
Event widoczny wyłącznie dla swojego Authora.
_Avoid_: Hidden, personal

**Cancelled Event** (Odwołane):
Event lub pojedyncze Occurrence, które się nie odbędzie, ale pozostaje widoczne w kalendarzu jako odwołane. Usunięcie to co innego: służy do pomyłek i nie zostawia śladu.
_Avoid_: Deleted, inactive

**Multi-day Event** (Kilkudniowe):
Event, który trwa od pierwszego do ostatniego dnia, zawsze całymi dniami, bez godzin; to jeden wpis, nie osobny Event na każdy dzień.
_Avoid_: Trip, long event, span, range

**Recurring Event** (Cykliczne):
Event powtarzający się co tydzień lub co rok.
_Avoid_: Series, repeat

**Occurrence** (Wystąpienie):
Jeden konkretny termin Recurring Eventu.
_Avoid_: Instance, exception

**Birthday** (Urodziny):
Coroczny Recurring Event z opcjonalnym rokiem urodzenia. Nie jest cechą Membera.
_Avoid_: Date of birth, anniversary

**Share** (Udostępnienie):
Pokazanie innej Family samego tytułu i terminu Eventu, bez prawa do edycji; Event nadal należy do Family, w której powstał.
_Avoid_: Copy, transfer, invite

### Przeglądanie i powiadamianie

**Calendar** (Kalendarz):
Główny widok Eventów danego Account: siatka miesiąca z planem wybranego dnia.
_Avoid_: Dashboard, home

**Agenda** (Potem):
Chronologiczna lista wszystkich Eventów widocznych dla danego Account, ze wszystkich jego Family, każdy pokazany raz.
_Avoid_: Feed, timeline

**Calendar Feed** (Kalendarz w telefonie):
Prywatny adres, przez który zewnętrzny kalendarz pokazuje czyjąś Agendę, tylko do odczytu i bez notatek.
_Avoid_: Sync, export, integration

**Reminder** (Przypomnienie):
Wiadomość wysłana przed Eventem do osób, których dotyczy, albo do tych, które same o nią poprosiły.
_Avoid_: Notification, alert

**Change Notice** (Powiadomienie o zmianie):
Wiadomość o tym, że Event zmienił termin lub miejsce, został odwołany albo usunięty.
_Avoid_: Reminder, update
