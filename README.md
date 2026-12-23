# Oryo web app (kairos-frontend)

The responsive web app of Oryo for regular users: find happenings nearby on a map, ask to join, organise your own.
Product facts: [PRODUCT.md](PRODUCT.md). Plan and decisions: [docs/plans/web-app.md](docs/plans/web-app.md).
The API is [kairos-backend](../kairos-backend) (`/web/...` routes).

## Stack

Vite, React, TypeScript, React Router; Redux Toolkit + RTK Query (native `fetch`), persisted in IndexedDB with an
offline write queue (outbox); Auth0 login with Authorization Code + PKCE (`@auth0/auth0-react`); MapLibre with
OpenFreeMap tiles; i18next (Polish, English); CSS Modules with the Oryo tokens (`src/styles/tokens.css`).
pnpm only, exact versions.

## Run it

Needs **Node.js 26.15.1** and the backend running on `http://localhost:3000` (see its README; also run
`pnpm avatars:generate` there once).

1. Copy `.env.example` to `.env` and fill in the Auth0 values. The Auth0 application must be a
   *Single Page Application* with `http://localhost:5173` as Allowed Callback URL, Allowed Logout URL and Allowed Web
   Origin, Refresh Token Rotation on, and access to the API audience the backend uses.
2. Start it:

   ```sh
   pnpm install
   pnpm dev        # http://localhost:5173; /web is proxied to the backend, so no CORS is needed
   ```

The interface language follows the browser (Polish or English, else English). Right after login the app asks once
whether it may use the position ("Use my location" or "Not now"); the answer is remembered on the device, and after a
yes discovery searches around the user straight away. The position stays on the device and only a search sends it.

## Checks

```sh
pnpm lint        # oxlint
pnpm test        # unit and component tests (Vitest + Testing Library)
pnpm test:e2e    # Playwright against a mocked API, desktop and phone, with axe (WCAG 2.2 AA) checks
pnpm build       # type check and production build into dist/ (static files, hostable anywhere)
```

`pnpm test:e2e` needs the browser once: `pnpm exec playwright install chromium`. It starts the app in the `e2e` mode,
where a test login replaces Auth0 (production builds never contain it).

## Hosting

`pnpm build` writes static files to `dist/` with a strict Content-Security-Policy. Set `VITE_API_BASE_URL` to the
backend's URL and add the app's origin to the backend's `CORS_ORIGINS`, and to the Auth0 application's URLs. The host
must serve `index.html` for unknown paths (client-side routes).

## Offline

What was loaded stays visible offline (IndexedDB). Create, edit, publish, join, withdraw, accept, cancel and complete
are queued and sent in order when the connection is back: a repeated create can't make a second happening
(`Idempotency-Key`), "already done" answers count as sent, and real conflicts (e.g. the happening filled up) undo the
change with a notice. An expired login pauses the queue until you log in again.
