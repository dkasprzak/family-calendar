# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite + TypeScript, PWA. Backend: .NET 10 Minimal API + PostgreSQL. Chosen by the user in `docs/initial-plan.md`.

## Users

Primary: a non-technical family member who opens the app rarely, on a phone, to find one date ("kiedy mam lekarza?"). When needs conflict, this person wins. Secondary: the family organizer who adds most events, and other adults and teenagers (accounts from 16). Younger children appear as Members without an account.

## Product Purpose

One shared family calendar, so that a question about a date has an answer anyone can find. Success: a non-technical person adds a visit alone, and later finds it in 10 seconds or less.

## Positioning

The family, not the individual, owns the calendar; every event says whom it concerns, including people without an account. Another family can be shown only an event's title and date.

## Operating Context

Used on a phone, often one-handed, in short visits. Polish UI. Events are doctor visits, school, weekly activities, trips, birthdays. Many people will read the same events in their phone's own calendar through the Calendar Feed.

## Capabilities and Constraints

- Domain terms: `GLOSSARY.md`. Binding decisions: `docs/adr/`.
- Events: timed, all-day, multi-day, weekly, yearly, private, cancelled (stays visible).
- Search must understand everyday words: "lekarz" has to find "Kardiolog, dr Nowak".
- A family can have more than five Members; the grid shows at most four dots per day and then a count.
- One time zone, Europe/Warsaw.

## Evidence on Hand

`prototypes/agenda`: five prototype variants (A to E) with synthetic data. No real names, users, testimonials or usage data exist; do not invent any. The product has no final name.

## Product Principles

1. The answer to "when" comes before everything else on the screen.
2. Nothing needs to be learned: labels over unexplained symbols.
3. Calm on the hundredth visit; charm never costs a tap.
4. Color means a person.
5. For the whole family, adults included; never childish.

## Accessibility & Inclusion

User-controlled text size (four steps, per account) on top of the system setting; layout must hold at 360 px at every step. Touch targets at least 48 px, high contrast, no unlabelled icons, color never the only signal, reduced motion respected.
