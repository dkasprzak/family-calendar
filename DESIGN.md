---
name: Family Calendar
description: The calendar you already know, where search answers "when" in the largest type on the screen.
colors:
  ground: "#ffffff"
  ink: "#1f2933"
  soft: "#55616d"
  past: "#65707b"
  field-border: "#84909c"
  cancelled-dot: "#939da7"
  fill: "#eef1f5"
  fill-hover: "#e4e9ef"
  blue: "#2563eb"
  blue-deep: "#1d4fd0"
  blue-tint: "#e1eafe"
  blue-selection: "#c9dafd"
  red: "#b3261e"
  member-raspberry: "#b8245a"
  member-teal: "#00798c"
  member-rust: "#984a00"
  member-green: "#1c7c42"
  member-violet: "#6b3fa0"
  member-magenta: "#a626a4"
  member-olive: "#6b6600"
  member-brown: "#5c3317"
typography:
  answer:
    fontFamily: "'Roboto Variable', sans-serif"
    fontSize: "1.625rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
  form-title:
    fontFamily: "'Roboto Variable', sans-serif"
    fontSize: "1.625rem"
    fontWeight: 500
    lineHeight: 1.25
  month:
    fontFamily: "'Roboto Variable', sans-serif"
    fontSize: "1.375rem"
    fontWeight: 500
    lineHeight: 1.25
  chosen-date:
    fontFamily: "'Roboto Variable', sans-serif"
    fontSize: "1.25rem"
    fontWeight: 500
    lineHeight: 1.4
  title:
    fontFamily: "'Roboto Variable', sans-serif"
    fontSize: "1.125rem"
    fontWeight: 500
    lineHeight: 1.3
  day-number:
    fontFamily: "'Roboto Variable', sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.4
    fontFeature: "tnum"
  body:
    fontFamily: "'Roboto Variable', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "'Roboto Variable', sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.4
  small:
    fontFamily: "'Roboto Variable', sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  block: "0.75rem"
  text-button: "1.5rem"
  pill: "1.75rem"
  full: "50%"
spacing:
  hair: "0.125rem"
  xs: "0.25rem"
  label-gap: "0.375rem"
  sm: "0.5rem"
  grid-side: "0.625rem"
  md: "0.75rem"
  page: "1rem"
  field: "1.25rem"
  section: "1.5rem"
components:
  button-add:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.ground}"
    rounded: "{rounded.pill}"
    padding: "0 1.375rem 0 1.125rem"
    height: "min(3.5rem, 60px)"
  button-add-active:
    backgroundColor: "{colors.blue-deep}"
  button-save:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.ground}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 1.5rem"
    height: "max(3rem, 48px)"
  button-save-active:
    backgroundColor: "{colors.blue-deep}"
  button-text:
    textColor: "{colors.blue-deep}"
    typography: "{typography.label}"
    rounded: "{rounded.text-button}"
    padding: "0 0.75rem"
    height: "max(3rem, 48px)"
  button-text-hover:
    backgroundColor: "{colors.fill}"
  search:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 1rem"
    height: "max(3rem, 48px)"
  search-focus:
    backgroundColor: "{colors.ground}"
  day:
    textColor: "{colors.ink}"
    typography: "{typography.day-number}"
    rounded: "{rounded.full}"
    size: "min(2.25rem, 44px)"
  day-hover:
    backgroundColor: "{colors.fill}"
  day-past:
    textColor: "{colors.past}"
  day-today:
    backgroundColor: "{colors.blue-tint}"
    textColor: "{colors.blue-deep}"
  day-selected:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.ground}"
  event-block:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.block}"
    padding: "0.75rem 1rem"
  event-block-hover:
    backgroundColor: "{colors.fill-hover}"
  later-row:
    textColor: "{colors.ink}"
    rounded: "{rounded.block}"
    padding: "0.5rem"
  later-row-hover:
    backgroundColor: "{colors.fill-hover}"
  member-chip:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 1rem"
    height: "max(3rem, 48px)"
  member-chip-family-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
  field:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.block}"
    padding: "0 1rem"
    height: "max(3rem, 48px)"
---

# Design System: Family Calendar

## Overview

**Creative North Star: "The Calendar You Already Know"**

This is the month calendar people already have on their phones, carried out at the level of Google Calendar and Apple Calendar. The user chose that standard on purpose over more original directions. Familiarity is the feature: the person who wins every conflict is non-technical, opens the app rarely, and wants one date.

The system has one idea of its own. Search answers "when" first: each result opens with its date and time in the largest type on the screen, and the event title comes second. Everything else stays quiet so that this answer, the selected day and the colors of the people can be seen at once.

The surface is white, with cool grey blocks, near-black ink and one blue. It fails if it becomes harder to use, childish, or tiring on daily use.

**Key Characteristics:**
- One phone column: search, month grid, the selected day, then "Potem".
- One blue for the app; the other hues belong to people.
- Dots under dates show who is busy; names beside dots say who it is.
- Flat grey blocks on white, with a single shadow under "Dodaj".
- Roboto throughout, scaled by the user from 0.875 to 1.45.

## Colors

White and cool greys, one working blue, and a small set of deep hues that stand for people.

### Primary
- **App Blue** (`blue`): the selected day, "Dodaj", "Zapisz", focus rings, the caret and native control accents.
- **Deep Blue** (`blue-deep`): text actions ("Dziś", "Wyczyść", "Anuluj", "Cały dzień", "Więcej"), today's numeral, and the pressed state of filled blue buttons.
- **Blue Tint** (`blue-tint`): the circle behind today when another day is selected.
- **Text Selection Blue** (`blue-selection`): the native text highlight only.

### Secondary: Members
Each Member has one color, used for their dot and for their chip when selected. White text on every one of these passes 5:1, and each passes 4.5:1 on the grey fill.
- **Raspberry** (`member-raspberry`), **Teal** (`member-teal`), **Rust** (`member-rust`), **Green** (`member-green`), **Violet** (`member-violet`), **Magenta** (`member-magenta`), **Olive** (`member-olive`), **Brown** (`member-brown`).

A Family hands the colors out in this order, as people are added, and a Member keeps theirs for good. From the ninth person on the colors repeat from Raspberry: more hues could no longer be told apart at the size of a dot, and the name beside the dot always says who it is. New colors go at the end of the list, so that nobody's color changes.

Dots follow one fixed Member order in every cell, so a person keeps the same relative place.

### Status
- **Alert Red** (`red`): the word "Odwołane" in event blocks, the border and message of an invalid field, and a menu action that takes something away ("Unieważnij zaproszenie"). It is never a Member color.

### Neutral
- **Ground** (`ground`): the page, sticky bars and form fields.
- **Ink** (`ink`): main text, the ring of a shared event's dot, and the selected "Cała rodzina" chip.
- **Soft Ink** (`soft`): secondary text, field labels, placeholders, weekday names, the month buttons, struck-through text, and the bar of a Multi-day Event of several people.
- **Past Grey** (`past`): numerals of past days and of days that cannot be picked.
- **Field Border** (`field-border`): the 1px outline of form fields.
- **Cancelled Dot** (`cancelled-dot`): the grid dot of a Cancelled Event.
- **Fill** (`fill`) and **Fill Hover** (`fill-hover`): the search pill, event blocks and unselected chips, and the hover step of tappable rows and blocks.

### Named Rules
**The Reserved Blue Rule.** Blue means the app: selection, today, actions, focus. No Member may be given a blue.

**The Color Is a Person Rule.** Apart from app blue and alert red, every hue on the screen is a Member. Do not use a hue for event categories, weekends, holidays or decoration.

**The Named Dot Rule.** A Member's color appears beside their name, or as a grid dot whose names are one tap away in the day plan. Color is never the only way to learn whom an event concerns.

## Typography

**Font:** Roboto Variable, with `sans-serif` as the fallback. One family does every job; weight and size carry the hierarchy. Weights are 400 for reading, 500 for titles and actions, and 600 for the search answer, today and the selected day.

### Hierarchy
- **Answer** (600, 1.625rem, 1.2, -0.01em): the date and time that open each search result.
- **Form title** (500, 1.625rem, 1.25): "Nowe wydarzenie".
- **Month** (500, 1.375rem, 1.25): "Grudzień 2026". The day numerals in "Potem" share its size and weight at line-height 1.1. Inside the form, the month drops to 1.125rem.
- **Chosen date** (500, 1.25rem, 1.4): the picked date in the form, above the grid.
- **Title** (500, 1.125rem, 1.3): event titles, the selected day's heading, "Potem" and the empty search heading. Text inside the title and time fields is 1.125rem at weight 400.
- **Day number** (400, 1.0625rem): grid numerals; 600 when today or selected. The search input and "Dodaj" use the same size.
- **Body** (400, 1rem, 1.4): place, note, field labels and help text.
- **Label** (500, 1rem, 1.4): time and people in an event, and text actions.
- **Small** (400, 0.875rem): weekday names and the month abbreviation in "Potem".

### Named Rules
**The When First Rule.** In search results the date and time come before the title and are the largest type on the screen. Nothing else on that screen may match their size.

**The Four Sizes Rule.** The user picks "Mała" (0.875), "Standardowa" (1), "Duża" (1.2) or "Bardzo duża" (1.45), stored per account, and this multiplies the root font size, which follows the text size set on the phone (`<meta name="text-scale">`). Without an Account, the phone's size alone holds. Set type in `rem`, and check every layout at 360px on all four steps.

Dates, times and grid numerals use tabular figures. Times are written without a leading zero ("8:15"). Text is in sentence case.

## Layout

**Canvas.** A single column for phones from 360 to 430px wide. There are no breakpoints; a wider layout has not been designed.

**Main screen, top to bottom.** The sticky search bar; the month header and grid; the selected day with its events; "Potem", the next events after that day; the family block; and "Dodaj", sticky at the bottom right. While a search is active, its results replace everything between the search bar and "Dodaj".

**Spacing.** The page margin is 1rem; the month grid uses 0.625rem, at most 10px, so that seven columns keep 48px targets at 360px. Blocks sit 0.5rem apart, "Potem" starts 1.5rem below the day plan, and form fields are 1.25rem apart.

**Month grid.** Seven equal columns, Monday first, with no grid lines and no days from neighbouring months. Cells are `max(min(3.25rem, 60px), 48px)` high.

**Holding at large text.** Every target is at least `max(3rem, 48px)` high (grid cells use the formula above). Where free growth would break the grid or header, size is capped: the day circle at 44px, dots between 6 and 7px, the month name at 6.6vw (6vw in the form), the month buttons at 4.8vw, the day heading at 6vw, and "Dodaj" at 60px high with 20px text. Names and chips wrap; a single name never breaks from its dot.

## Elevation & Depth

Flat. Depth comes from grey blocks on white, not from shadows. Sticky bars are solid white, without a line or shadow.

### Shadow Vocabulary
- **Floating action** (`box-shadow: 0 4px 12px rgb(31 41 51 / .24)`): "Dodaj", because it floats above scrolling content.
- **Menu** (`box-shadow: 0 8px 24px rgb(31 41 51 / .14), 0 2px 6px rgb(31 41 51 / .08)`): a person's open menu on the Members Screen, which floats over the rows below it.
- **Search focus** (`box-shadow: inset 0 0 0 2px #2563eb`): an inner focus ring, not elevation.

### Named Rules
**The One Shadow Rule.** Only what floats casts a shadow: "Dodaj", and a menu while it is open.

### Motion
Changing the month slides the new grid in by 2rem from the side it comes from, fading from 0.3 opacity (220ms, `cubic-bezier(.2, .8, .2, 1)`). The day circle changes color in 150ms. With reduced motion, both are off. Nothing else moves.

## Shapes

Three shapes, each with one job. **Rounded blocks** (0.75rem) hold content and input: events, "Potem" rows, form fields. **Pills** (1.75rem) are for search, filled buttons and chips; text buttons use 1.5rem, seen only on hover and focus. **Circles** are dates and people: the day marker and the dots.

Borders are rare: 1px on form fields and a 1.5px ink ring on a shared event's dot. Icons are drawn as 24-unit outlines with a 2px stroke and round ends, and always sit beside a visible word or inside a labelled field.

## Components

### Buttons
Plain and labelled; blue only where something happens.
- **"Dodaj":** a filled blue pill with a plus icon and the word, always in reach at the bottom right. Pressed: deep blue. Focus: 2px ink outline, so that it shows against the blue.
- **"Zapisz":** the same blue pill without an icon or shadow, at the top right of the form.
- **Text buttons:** deep blue, weight 500, with no background until hover (grey fill).
- **Focus elsewhere:** 2px blue outline, 2px offset.
- Filled buttons have no hover or disabled state.

### Search
A grey pill with a magnifier and the placeholder "Szukaj, np. lekarz". On focus it turns white with a 2px inner blue ring. "Wyczyść" appears beside it as soon as there is text. Results start at the third character.
- **Result:** a tappable event block: date and time ("12 stycznia, 8:15" or "12 stycznia, cały dzień", with the year unless it is this one); weekday and distance ("Wtorek, za 25 dni"); title; people; place; note. Tapping opens that day in the grid.
- **A Multi-day Event:** all of its days answer, "27 grudnia – 2 stycznia 2027" or "27–30 grudnia". One under way counts as coming, reads "Trwa, koniec pojutrze" in place of the weekday, and opens today.
- **Above the results:** a plain count of all of them, "4 wydarzenia", at title size.
- **Order:** from today on, the nearest first; then, under the heading "Minione", the past, the latest first.
- **Nothing found:** "Nie ma takiego wydarzenia", then "Spróbuj krótszego słowa, imienia albo nazwy miesiąca."

### Month Grid (signature)
The familiar month, used both to browse and to pick a date in the form.
- **Header:** month and year on the left; neighbouring months on the right as a chevron with a short name ("lis", "sty"). The buttons are at least 48px wide and the header items sit 6px apart, so the longest month name fits on one line. A horizontal swipe also changes the month.
- **Day states:** default ink; past grey; today in deep blue on a tint circle; selected in white on a blue circle, which also wins over today; hover on a grey circle.
- **Dots:** one per Member with something that day, 2px apart. A whole-family event shows every Member's dot. A shared event from another family adds a hollow ink ring; a Cancelled Event adds one grey dot in place of its Members' dots.
- **Multi-day Events:** one continuous bar across the days they cover, never repeated dots. The bar lies at the foot of the date, 4px high, under the dots of that day. Pieces of neighbouring days meet with no gap; a rounded end, 3px in from the edge, marks the real first or last day, and a flat end at the edge of the grid says the Multi-day Event goes on into the next week or month. Multi-day Events at the same time get lanes 2px apart, the longer one lowest, and each keeps its lane from its first day to its last within the month on screen (another month may give it another lane); a lane freed by a Multi-day Event that ended is taken by the next one. At most two lanes fit; a third Multi-day Event at once shows the dots of its people instead.
- **Bar color:** the Member's color when the Multi-day Event concerns exactly one person; neutral Soft Ink when it concerns several people or the whole family, because one hue cannot stand for several people. The names are one tap away in the day plan, as with dots.
- **Limit:** at most four dots under a date; the rest become a count, for example "+2" (decided after the prototype). The count is Soft Ink, weight 500, at most 12px; beside it the dots are 6px and 1px apart, so that full days next to each other stay separate at 360px.
- **In the form:** the same grid with the same dots, so free days are visible. Past days are disabled and the button for the previous month is hidden in the current month.

### Event Blocks
Grey rounded blocks, one per event, stacked 0.5rem apart.
- **Order:** title; time and people; place; note; then "Tylko dla mnie", "Co tydzień" or "Co rok".
- **A Multi-day Event:** stands in the plan of each of its days, its time being all of them: "27 grudnia – 2 stycznia 2027, cała rodzina". The same text stands wherever an event's time is given.
- **People:** a 0.625rem dot beside each name. With nobody named, the text is "cała rodzina" without dots. A shared event reads "udostępnia rodzina" and that family's name, and shows title and date only.
- **Cancelled:** title and time are struck through in soft ink, with a red "Odwołane" under the title. The block stays in its place.
- **Empty day:** one soft line, "Nic nie zapisano na ten dzień." In a calendar without a single event, a grey block invites to add the first one instead.
- **Not loaded:** a red sentence under the grid with "Spróbuj ponownie"; a day is never called empty before its events are known.
- In the day plan blocks are not tappable; in search results they are, and darken on hover.

### "Potem" List
Up to six next events that start after the selected day, as rows without a background; a Multi-day Event under way is in the day plan instead, so it is never listed twice: a large day numeral over a short month name, then the title and a soft line with time and people. Tapping a row opens that day. "Pokaż więcej" unfolds the list when there is more. Dates outside the current year show the year, here and in the day's heading.

### Member Chips
Grey pills answering "Kogo dotyczy?", each with a dot and a name, wrapping onto new lines. Selected: the chip fills with the Member's color, text turns white, and a check replaces the dot. "Cała rodzina" comes first with a people icon, is the default, and fills with ink. Choosing a person clears it; clearing the last person brings it back. Check, icon and dot take the same space, so that chips never move under the finger. In the form they stand between the name and the date.

### Members Screen
"Członkowie rodziny" opens from "Zmień członków rodziny" in Ustawienia, for an Owner only, and "Wróć" leads back there. "Wróć" at the top left; one row per person with dot, name and, at the right, three dots that open that person's menu; below, "Nowa osoba" asks for nothing but a name.
- **The menu:** a white card below the dots, rounded 1rem, with a 1px Fill Hover line and the Menu shadow, as wide as its longest action. Each action is a whole 48px row, rounded 0.625rem and grey on hover, with a 20px outline icon in Soft Ink before a word in Ink at weight 500: a pencil for "Zmień imię", a paper plane for "Zaproś", a link for "Nowy link". "Unieważnij zaproszenie" takes something away, so it stands last, under a thin line, in Alert Red with a crossed-out circle. While the menu is open, its dots stay on a grey circle. "Zmień imię" turns the row into a field with "Zapisz" and "Anuluj". For somebody without an Account the menu adds "Zaproś", or "Nowy link" and "Unieważnij zaproszenie" while a link works. A tap elsewhere or Escape closes it, and the focus goes back to the dots.
- **Invites:** under the name of somebody without an Account, a soft line says "Nie korzysta jeszcze z aplikacji." or "Zaproszenie ważne do 25 grudnia.", so the Owner sees who was invited without opening anything. A new link replaces the one before.
- **The link:** shown once, right after it is made, in a read-only field "Link dla: <name>" with the hint "Działa 7 dni i tylko raz." Below: "Udostępnij" (the phone's share sheet, where there is one) as the filled button, "Kopiuj link" and "Gotowe".

### Invite Screens
The link opens one screen with the family's name in the heading, who invites and as whom the person joins, and a single "Dołącz". Somebody not logged in logs in after that tap and lands in the Calendar without another one. A link that no longer works says why (expired, used or revoked) and names the Owner who can send a new one; somebody already in that Family is told so, and the Invite stays for whom it was meant.

### Family Block and Settings
**Family block:** the last thing on the main screen, a grey block (Fill, rounded 0.75rem, no shadow) with the family's name and "Ustawienia" with a gear. Everything sits on the left, because "Dodaj" floats over the right side while the page scrolls, and "Dodaj" comes to rest below the block.

**Ustawienia:** one screen in sections split by a thin line. "Rodzina: <name>" lists every Member with their dot, then "Zmień członków rodziny" for an Owner. "Rozmiar tekstu" lists the four sizes as radio rows, each a whole 48px row; a choice takes effect at once, so the person sees it before leaving, and comes back with a red sentence if it could not be saved. "Konto" has "Wyloguj się" opposite its heading and the e-mail below. The Calendar Feed (#16) adds its own section here.

**Icons in text buttons:** "Ustawienia" (gear), "Wróć" (arrow) and "Wyloguj się" (door) lead with an icon; the word always stays. The one exception is the three dots of a person's menu on the Members Screen, a sign familiar from every phone: they stand alone, named "Więcej: <name>" for screen readers, because a word repeated in every row would crowd the names.

### Form Fields
**New event:** grey blocks (Fill, rounded 0.75rem) whose rows are fields, split by a thin white line. The whole row is the target. Labels never disappear, and nothing that looks like a value is a label.
- **Text rows** (name, place, note): a small soft label above the text, inside the row; at least 4rem high.
- **Hour rows:** label on the left, value on the right in deep blue, because a tap changes it. "Godzina" starts as "Cały dzień". Once an hour is picked, the row reads "Godzina od", "Godzina do" appears with "Dodaj", and "Zmień na cały dzień" stands below the block.
- **Date:** the chosen date over the month grid, without a question above it.
- **Multi-day Event:** under the grid, a row "Do kiedy" reads "Ten sam dzień" and opens the phone's date picker, which offers no day before the first. Once a later day is picked, the chosen date reads "27 grudnia – 2 stycznia 2027", the hour rows go away, because a Multi-day Event takes whole days, and "Zmień na jeden dzień" stands below the row. A day before the first is pointed out: "Wybierz dzień nie wcześniejszy niż początek."
- **Rare fields** (place, note, later repeat and "Tylko dla mnie") wait behind "Dodaj miejsce lub notatkę".
- **Focus:** like the search, the row turns white with a 2px inner blue ring.
- **Error:** the ring is red, focus moves to the row, and a red sentence inside it says what to do: "Wpisz nazwę, żeby zapisać wydarzenie."

**Login and setup:** white outlined fields, rounded 0.75rem, 48px minimum, with a soft label above. Focus: blue border and outline. Errors: the same in red, with the sentence below.
- **Form bar:** "Anuluj" on the left and "Zapisz" on the right, sticky at the top.

### Open, Not Decided
Do not treat today's behavior here as a rule.
- **Not designed yet:** the save confirmation, event editing and cancelling, a dark theme, and wide screens.

## Do's and Don'ts

### Do:
- **Do** open every search result with its date and time at 1.625rem, weight 600.
- **Do** put a name beside a Member's dot everywhere outside the grid.
- **Do** keep every target at least 48px high, and check 360px at text scales 0.875, 1, 1.2 and 1.45.
- **Do** give every icon a visible word, or place it inside a labelled field. Only a person's three-dot menu stands alone.
- **Do** keep Cancelled Events visible: struck through, with the word "Odwołane".
- **Do** check that a new Member color passes 4.5:1 against both white and the grey fill (#eef1f5), and is clearly neither blue nor alert red.
- **Do** write interface text in short, everyday Polish.

### Don't:
- **Don't** give a Member a blue; blue belongs to selection, today and actions.
- **Don't** use a hue to mean a category, a weekend or a holiday.
- **Don't** replace the dots under dates with strokes; the user chose dots.
- **Don't** add shadows to event blocks, bars or fields.
- **Don't** add illustrations, mascots or playful effects; the app serves adults as much as children.
- **Don't** let anything on the search results screen match or exceed the size of the date.
