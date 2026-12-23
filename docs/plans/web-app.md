# Plan: Oryo web app (React)

Status: **Implemented (2026-12-22).** Backend changes it needs: `kairos-backend/docs/plans/web-frontend-support.md` (B1–B8). Product facts: `PRODUCT.md`.

A responsive web app for regular users (no admin screens): find happenings nearby on a map, apply to join, and organise your own. Core flow: user A publishes a happening, user B finds it and applies, A accepts (or B joins at once when approval is off).

## 1. Stack (decided)

| Area | Choice |
|---|---|
| Build | Vite, React, TypeScript (strict), pnpm, exact versions (`saveExact: true`) |
| Routing | React Router (library mode) |
| State | Redux Toolkit + RTK Query (native `fetch`), persisted with redux-persist in IndexedDB; no Undici |
| Auth | `@auth0/auth0-react`: Authorization Code + PKCE against the same Auth0 tenant and API audience the backend already validates. No new auth method. |
| Map | MapLibre GL via `react-map-gl`, OpenFreeMap tiles (no key) |
| Country | `@rapideditor/country-coder` (ISC), offline in the browser |
| i18n | i18next + react-i18next; Polish and English only |
| Styling | Plain CSS Modules with Oryo tokens (brand board: Deep Teal, Teal, Sunshine, Mist, Sand; Plus Jakarta Sans, self-hosted via `@fontsource`) |
| Icons | Lucide (ISC), one icon per category |
| Tests | Vitest + React Testing Library; Playwright e2e with a mocked API; axe checks (`@axe-core/playwright`, WCAG 2.2 AA rules) |

Static build (`dist/`), hostable anywhere. In development, Vite proxies `/web` to `http://localhost:3000`, so no CORS is needed locally (B7 covers hosting).

## 2. Login (PKCE)

- `Auth0Provider` with `VITE_AUTH0_DOMAIN`, `VITE_AUTH0_CLIENT_ID`, `VITE_AUTH0_AUDIENCE` (`.env`, gitignored; `.env.example` committed with the Auth0 settings to use). `VITE_API_BASE_URL` is empty in development (Vite proxy) and set for hosted builds.
- **Needs from you:** an Auth0 application of type *Single Page Application* with Allowed Callback, Logout and Web Origin URLs `http://localhost:5173`, its API access allowed for the `https://api.kairos` audience.
- After login: `POST /web/identity/session` (records the login, creates the account on first login), then `GET /web/profiles/me`. Logout: `DELETE /web/identity/session`, then Auth0 logout.
- **Unverified e-mail:** a gate screen with "Resend verification e-mail" and the own profile; everything else is blocked, as the backend does.
- **Tokens:** refresh-token rotation, cached in `localStorage`, so a reload or an offline period doesn't force a new login and queued writes can be sent later. Mitigation for XSS: a strict Content-Security-Policy (only self, Auth0 domain, API, tile host), no `dangerouslySetInnerHTML`. Rotation must be enabled on the Auth0 application (§7, question 1).

## 3. Screens

| Route | Screen | Domain |
|---|---|---|
| `/` | **Discover**: full-screen map, my position, radius circle, category chips, result pins with category icons, list sheet with the same results | discovery |
| `/happenings/:id` | **Happening**: title, organizer avatar + nickname, category and activity type, time, deadline, free slots, approximate or exact location map, *Apply* / *Join*, *Withdraw*; once joined (and for the organizer): the joined participants with avatars and nicknames | meeting |
| `/meetings` | **My meetings**: requested, joined, rejected, withdrawn; withdraw; status explained | meeting |
| `/organize` | **My happenings**: drafts, open, fully booked, past; *New happening* | management |
| `/organize/new`, `/organize/:id/edit` | **Happening form**: title, description, category → activity type, place picked on the map, start, end, joining deadline, capacity 2–100, requires approval; save draft, publish | management |
| `/organize/:id` | **Manage**: status, unpublished edits and *Publish*, version list, requests with avatars (*Accept*), *Cancel*, *Complete* | management |
| `/me` | **Me**: own avatar and nickname, reputation, logout | — |

Plus: login landing, e-mail verification gate, "location needed" state, "Oryo isn't available here yet" (empty catalog), offline banner with the number of queued actions, conflict notices.

## 4. Discover

- **Position:** browser Geolocation API after the user taps *Use my location* on the question shown once right after login (the answer is remembered on the device, and the browser is asked to keep the device's data); after a yes, discovery locates the user on opening. Denied or unavailable: the user drags the map and taps *Search here*. The position stays on the device; only the search request sends it to the backend.
- **Radius:** the user sets any value from 500 m to 10 km with a slider (100 m resolution; also adjustable with the keyboard), shown as "1.3 km"; the circle on the map follows it. The last value is remembered on the device; first use starts at 5 km. Values outside the range can't be sent (the backend also refuses them, B1).
- **Categories:** chips with icons, any number selected (none = all); sent as `categoryIds`. Optional activity type filter inside one category.
- **Results:** pins at the approximate location with the category icon; clustered when close; selecting a pin opens the happening card. Nearest first in the list. Distance shown rounded.
- Search runs again when position, radius or categories change (debounced).

## 5. Catalog and texts

- **Country:** `country-coder` turns the position into an ISO code (PL). The catalog is fetched with `GET /web/activity-catalog?country=PL` **once**, the first time a screen needs it (search filters or the happening form), then kept in the persisted store per country (B5). No refetch until the app version changes.
- **Texts for codes** live in the frontend: `src/i18n/{pl,en}/catalog.json`, 23 categories and 432 activity types in each language (Polish from `docs/activity-catalog-codes.md`, English written for this change). A code without a text shows the code.
- **Language:** from the browser (`navigator.languages`, first match of `pl` or `en`, else English). No switch in the UI for now. Dates, times and distances with `Intl` in that language.
- Backend error codes (`INVALID_CONTENT`, `HAPPENING_FULL`, `JOINING_DEADLINE_PASSED`, …) map to translated messages.

## 6. Avatars

- Every user is shown with the avatar of their nickname: `GET /web/avatars/:nicknameKey` (B4), fetched with the bearer token, stored in the Cache Storage API, shown via object URLs. Each file is downloaded once per device.
- Other users' nicknames: `organizerAccountId` from happenings and search results, account ids from request lists and the joined-participants list (B8); resolved in batches with `GET /web/profiles/nicknames` (B3) and kept in the store (nicknames never change).
- `prefers-reduced-motion`: show the first frame as a still image.

## 7. Offline (Redux)

- **Reads:** the last search, happening details, my happenings, my meetings, catalog, nicknames and avatars stay visible offline (RTK Query cache persisted in IndexedDB).
- **Writes are queued:** create, edit, publish, join, withdraw, accept, cancel, complete go to a persisted **outbox** when offline or when the request fails for network reasons. The UI applies them optimistically and marks them *Waiting to send*.
- **Replay** in order when the browser is back online (and at start-up), one at a time, with backoff:
  - create sends a client-generated `Idempotency-Key` (B6), so a retry never creates a second happening; later queued actions on that happening wait for its id;
  - "already done" answers (`ALREADY_PARTICIPATING`, `NOTHING_TO_PUBLISH`, `INVALID_STATUS` on withdraw/accept) count as success;
  - real conflicts (`HAPPENING_FULL`, `JOINING_DEADLINE_PASSED`, `HAPPENING_CLOSED`, validation errors) undo the optimistic change and show a notice that explains what happened;
  - 401 pauses the queue until the user logs in again.
- The queue belongs to the logged-in account; logout with pending actions asks first, then clears them.

## 8. Design

Operate mode: precise, calm, fast to scan. The Oryo brand board is binding (colours, typeface, wordmark). Map-first discovery; touch targets ≥ 44 px; works from 360 px wide to desktop; keyboard and screen-reader paths for every action (the map has a list equivalent). A DESIGN.md is recorded after the first build.

## 9. Tests

- **Unit/component (Vitest + RTL):** radius limits and formatting, category selection to query, language detection, code texts and fallback, outbox reducer and replay rules, error-code messages, nickname/avatar resolution, verification gate.
- **E2E, mocked API (Playwright):** fake backend with routes; a test-only auth provider (used only in the `e2e` Vite mode, not in production builds) logs in as user A or B. Flows: A creates and publishes → B finds it on the map with a category filter and radius → B applies → A accepts → B sees *Joined*; B joins while offline and the queued action is sent when back online; conflict notice when the happening filled up meanwhile.
- **Accessibility:** axe on every screen in the e2e runs; no serious or critical violations.
- **Done checks:** `pnpm build`, `pnpm lint`, `pnpm test`, `pnpm test:e2e`, plus the app running against the local backend (login with real Auth0 needs the SPA application from §2).

## 10. Steps

1. Backend B1–B8 with tests and docs (backend plan), avatars generated and reviewed.
2. Scaffold Vite app, tokens, fonts, layout shell, router, store, persistence, i18n.
3. Auth0 PKCE login, session call, verification gate, logout.
4. Catalog per country + texts (pl, en) + category icons.
5. Discover: location, radius, categories, map with pins, list, happening card.
6. Happening details and meeting (apply, join, withdraw, my meetings).
7. Management (my happenings, form with map picker, publish, versions, requests, cancel, complete).
8. Avatars and nicknames.
9. Offline outbox and replay.
10. Tests (unit, e2e mocked, axe), README, `.env.example`.

## 11. Decisions (2026-12-22)

1. **Auth0:** `.env.example` lists the settings; the user creates the SPA application (refresh-token rotation on) and puts its client ID into `.env`.
2. **Version history in Manage:** the version list only (version number and content of each); no diff between versions for now.
3. **Radius:** chosen by the user, any value from 500 m to 10 km (§4).
4. **Joined participants see each other** (backend B8), shown on the happening screen.

## 12. Implementation notes

- Radius: slider with 100 m steps between 500 m and 10 km, remembered on the device; the backend refuses other values.
- Pins in the same ~300 m cell are grouped into one pin with a count (no zoom-based clustering yet, marked `shortcut:`).
- The form's "Use my position" also sets the meeting point, so the place can be chosen without the map (keyboard, screen readers).
- Dates use the browser's own tag for the chosen language (e.g. en-GB), numbers and distances too.
- Writes always go through the outbox; online they are sent at once and the screen gets the answer (validation errors show in the form).
- New packages younger than pnpm's minimum release age were replaced by the previous release instead of adding exceptions (lucide-react 1.94.0, maplibre-gl 6.23.0, oxlint 1.98.0).
- `e2e/screenshots.spec.ts` captures every screen when `SHOTS_DIR` is set (skipped otherwise).
- Not done: DESIGN.md (record it with `/impeccable document` once the screens settle).

