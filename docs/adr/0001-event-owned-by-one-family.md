# Event należy do jednej Family, inne widzą tylko tytuł i termin

Ten sam Event (np. urodziny dziecka) bywa potrzebny w kilku Family, ale Family jest granicą widoczności, a Eventy mogą zawierać dane o zdrowiu. Event ma więc dokładnie jedną Family, która nim zarządza, a Share pokazuje innej Family wyłącznie tytuł i termin, bez prawa do edycji. Kto należy do obu Family, widzi pełną wersję, i to raz.

## Considered Options

- **Kopia Eventu w każdej Family**: prostsza izolacja danych, ale kopie rozjeżdżają się po zmianie terminu, a Agenda musiałaby wykrywać duplikaty.
- **Współwłasność Eventu przez wiele Family**: brak jednej odpowiedzi na pytanie, kto może edytować i co się dzieje po usunięciu jednej z Family.

## Consequences

Widoczność ma dwa poziomy (pełny oraz tytuł i termin), więc każde miejsce pokazujące Eventy, w tym Calendar Feed, wyszukiwarka i eksport, musi je rozróżniać.
