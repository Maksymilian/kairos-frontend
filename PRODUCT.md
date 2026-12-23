# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + React + TypeScript single-page app (static files, hostable anywhere), React Router, Redux Toolkit with RTK Query persisted in IndexedDB and an offline write queue, Auth0 login (Authorization Code + PKCE), MapLibre with OpenFreeMap tiles, i18next (Polish, English), plain CSS Modules with the Oryo tokens. The backend is `../kairos-backend` (NestJS, REST under `/web/...` for this client). Details: `docs/plans/web-app.md`.

## Users

Adults (18+) in Warsaw who want to meet people spontaneously, near where they are, in the next hours or days.

- **Joiners** look for a happening nearby with a free slot and join it.
- **Organizers** create a happening (e.g. padel for four) and want every slot filled; when someone withdraws, they need a replacement fast.

The pilot targets sport and paid group activities in Warsaw. Joiners and organizers matter equally.

## Product Purpose

Oryo makes spontaneous meetups happen and fills free slots. A happening is a specific event at a place and time with a limited number of places; people discover happenings within 10 km, join, withdraw, and a released slot goes back to discovery so someone else can take it.

Success is real meetings with every slot filled: slots filled per week, time to first meeting, repeat meetings, few no-shows and incidents (the PDF's KPIs, §34). The biggest risk is too little local activity for discovery to feel alive.

## Positioning

Replacement matching is the core: the product's centre is filling a freed slot in a happening that is about to happen, not listing events. Later stages add a live map of nearby social rooms (temporary, place-based spaces that can turn into happenings). Competition and the uniqueness of rooms have not been independently verified (PDF §35).

## Operating Context

- Used on the go, on a phone browser and on desktop, often shortly before a meeting.
- One account across web and a future mobile app: shared login, global logout, both sessions at once (PDF §35).
- Discovery is distance-first: nearest first, at most 10 km, only happenings with a free slot and an open joining deadline.
- Language: the interface language is picked automatically (browser, then default) and can be changed; never from IP or city. Meeting languages are separate from the interface language.

## Capabilities and Constraints

**Built in the backend:** Auth0 login with required e-mail verification; generated unique nickname and profile; reputation score; happenings (create, edit as a hidden draft, publish as numbered versions, roll back, cancel, complete); joining with optional organizer approval (default: joined at once); withdrawing; replacement search when a slot is released; nearby search; Activity Catalog of 23 categories and 432 activity types.

**Rules the UI must respect:**
- Users with an unverified e-mail may only log in, resend verification, and view their own profile and reputation.
- Exact location is shown only to the organizer and joined participants; everyone else sees an approximate location (a ~300 m grid cell).
- Only the organizer changes a happening. Edits stay hidden until published.
- `joiningDeadline ≤ startsAt < endsAt`; capacity 2–100, organizer included; after the joining deadline nobody can join.
- Category and activity type are codes (e.g. `SPORT`, `PADEL`); the frontend translates them. Show the code if a translation is missing.
- Sign-up asks for no name, phone, photo, address or GPS (PDF §32).

**Terminology:** happening, meeting (one person taking part in a happening), organizer, participant, slot, available slots, joining deadline, requires approval, replacement, category, activity type, approximate location, nickname, reputation (`kairos-backend/docs/ubiquitous-language.md`).

**Planned, not built:** chat, notifications with quiet hours, waiting list, reviews, map and nearby social rooms, availability matching, pet and religious happening rules, voluntary "coffee" support.

**Undecided:** final five languages (proposed pl-PL, en-GB, de-DE, es-ES, fr-FR); first meetings only in public places; age policy details; payments and ticket transfer.

## Brand Commitments

- **Name:** Oryo (public). Kairos is the internal codename used in code and documents.
- **Tagline:** "Więcej niż codzienność".
- **Brand board (binding):** `../Oryo Teal and Sunshine Brand Board.png`. Palette as named there: Deep Teal `#004D4B`, Teal `#009E98`, Sunshine `#FFC629`, Mist `#E6F6F5`, Sand `#F4F8F5`. Typeface: Plus Jakarta Sans. Wordmark with a teal-to-sunshine gradient on the "y"; square app icon in Deep Teal and in Sand.
- **Assets:** `../Elegant Teal Oryo Wordmark.png`, `../Oryo_ Flowing Connections.png`, `../Oryo Teal and Sunshine Brand Board.png`.

## Evidence on Hand

- Product design document: `../Kairos_Event_Storming_v2_6_MongoDB.pdf` (Polish).
- Activity Catalog codes with Polish names: `../kairos-backend/docs/activity-catalog-codes.md`.
- No users, testimonials, partners, metrics or press yet. The PDF's revenue example (§34) is explicitly hypothetical; never present it as a forecast. Do not invent activity, members or reviews.

## Product Principles

1. **Real meetings over screen time.** No fake activity and no pressure to stay in the app (PDF §34).
2. **A free slot is the product.** Make it fast to see what has room nearby and to take it; a released slot is back in discovery at once.
3. **Privacy by default.** Ask for the minimum at sign-up; never reveal someone's exact or home location; show the meeting point only to people who joined.
4. **Trust before reach.** Verified e-mail before taking part; organizers stay in control of their happening.
5. **Open to everyone.** Neutral towards beliefs and backgrounds; no question requires declaring religion or other sensitive traits (PDF §38.1).

## Accessibility & Inclusion

- At least five complete interface languages from the public MVP (PDF §36); adding a language must not need a domain change. Locale fallback: locale → language → en.
- Adults only (18+).
- No accessibility standard has been chosen yet.
