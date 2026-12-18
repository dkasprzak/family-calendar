# Logowanie bez haseł

Z aplikacji korzystają osoby nietechniczne, które zapominają haseł, więc logujemy wyłącznie przez Google albo e-mailem z linkiem i 6-cyfrowym kodem. Kod jest konieczny, bo na iPhonie link z e-maila otwiera się w Safari, a nie w zainstalowanej PWA.

## Considered Options

- **E-mail i hasło**: nie zależy od dostarczalności poczty, ale wymaga resetu hasła, który i tak działa przez e-mail.

## Consequences

Dostarczalność e-maili staje się krytyczna: gdy poczta nie dochodzi, osoba bez konta Google się nie zaloguje.
