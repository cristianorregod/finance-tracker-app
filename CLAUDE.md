# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

The frontend of a personal finance tracker: a React 19 + TypeScript SPA (installable PWA)
built with Vite. It talks to `finance-tracker-api` (FastAPI, `/v1`), which owns every
balance and report. Read `README.md` first.

## Commands

```bash
pnpm dev                 # http://localhost:5173 (API expected at http://localhost:8000)
pnpm lint                # ESLint flat config
pnpm typecheck           # tsc --noEmit (app + Vite config)
pnpm test --run          # Vitest, single run
pnpm build               # production build (with the service worker)
pnpm gen:api             # regenerate src/shared/api/schema.d.ts after API changes
```

Before every commit run `pnpm lint && pnpm typecheck && pnpm test --run && pnpm build`.

## Architecture rules

- **Feature folders** under `src/features/<feature>/` with `api/` (TanStack Query hooks),
  `model/` (pure TypeScript: logic, types, no React) and `ui/` (components).
- **Container-presentational.** Route containers call the query hooks; presentational
  components only receive props and render.
- **Shared code** lives in `src/shared`: `api/` (typed client, session, query keys), `ui/`
  (tokens and atomic UI: atoms, molecules, organisms), `lib/` (framework-free helpers such as
  money and dates) and `hooks/`.
- **Cross-feature use** goes through another feature's `api/` hooks, `model/` functions or a
  named UI export. Connections between features (pay a card from Cuentas, an account's
  movements, the capture sheet) are wired in `src/app` through props.
- **Sheets are URL state** (`?tx=`, `?nuevo=`, `?editar=`, `?pagar=`) rendered by
  `src/app/AppSheets.tsx`; screen-specific sheets (`?linea=`, `?cubre=`, `?meta=`, `?credito=`,
  `?pago=`, `?plantilla=`) are rendered by their screen. Open and close them with
  `useSheetParams` and add new keys to `SHEET_PARAMS`.
- **Invalidate with `src/shared/api/query-keys.ts`**: anything that writes a movement calls
  `invalidateLedger`; planning writes (budget lines and settings, fund links, goals, loans,
  recurrence templates) call `invalidatePlanning`.
- **Server state only in TanStack Query.** Do not add Redux or another global store.
  Small client-only state (theme, last used account) uses `localStorage` behind a helper.
- **Styling** is plain CSS: tokens in `src/shared/ui/tokens.css`, one `*.module.css` per
  component. No Tailwind, no component libraries. Keep the prototype's visual language:
  metro-map lines per category group, Figtree, `light-dark()` tokens.

## Domain rules that are easy to get wrong

- **Money**: the API sends and receives decimal strings. Convert to integer minor units
  (`bigint`) before any arithmetic. Never add or subtract floats.
- **Dates**: plain `YYYY-MM-DD` strings in `America/Bogota`. Never call
  `new Date('YYYY-MM-DD')`; it parses as UTC and shifts the day.
- **Balances are computed server-side.** Never derive an account balance on the client.
- **Planning figures are computed server-side too**: pace, planned by day, fund available and
  payable, goal progress, installments paid and card statements come from the API; `model/`
  only formats them. Card statements and upcoming card payments are estimates and say so.
- **Deletes wait for the undo toast** to expire before calling the API (see
  `useDeleteWithUndo`); the toast's `onExpire` is where delayed work commits.

## Tests

Vitest + Testing Library + MSW. `src/test/handlers.ts` implements the API over an in-memory
db (`src/test/db.ts`, reset after each test); `renderApp({ route })` renders the real routes.
Put pure logic in `model/` and unit-test it; component-test flows through `renderApp`.
Planning reports are simulated in `src/test/budgets.ts`, `goals.ts` and `loans.ts` (funds, card
statements and upcoming items are seeded rows); `src/test/recipes.ts` seeds the design's
recetario (4.1 pace, 4.2 fund, 4.4 goal, 4.5 loan, 4.6 upcoming).

## Language

Code, identifiers, comments, commits and docs are in English. All user-facing copy is in
Spanish (Colombia). Commits follow Conventional Commits.

## Data hygiene

The repository is public. Use generic sample data only (`dev@example.com`, "Banco A",
"Tarjeta Visa"). Never commit `.env` files, real names or real balances.
