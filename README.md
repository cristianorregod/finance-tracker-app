# Finance Tracker App

Mobile-first web app (installable PWA) for day-to-day personal finances: quick capture of
movements, accounts and credit cards, net worth and monthly spending, plus planning: budgets
with a pace, funds linked to categories, savings goals, loan cards, recurring payments and
upcoming payments. It is the frontend of
`finance-tracker-api`, the companion FastAPI ledger where balances and reports are computed
server-side.

The UI is in Spanish (Colombia); code, comments and docs are in English.

## Quick path

Requires Node 24+ and pnpm (the version is pinned in `package.json`).

```bash
pnpm install
pnpm dev            # http://localhost:5173, talks to the API at http://localhost:8000
```

Run the API locally first (see its README). In development the API allows
`http://localhost:5173` through CORS by default.

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8000` | Base URL of the API, read at build time |

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Vite dev server with hot reload |
| `pnpm build` | Production build in `dist/` (with the service worker) |
| `pnpm preview` | Serve the production build locally |
| `pnpm lint` | ESLint (typescript-eslint, react-hooks) |
| `pnpm typecheck` | `tsc --noEmit` for the app and the Vite config |
| `pnpm test` | Vitest in watch mode (`pnpm test --run` for a single run) |
| `pnpm gen:api` | Regenerate `src/shared/api/schema.d.ts` from the API (see below) |
| `pnpm gen:icons` | Regenerate the PWA icons in `public/` from `public/icon.svg` |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, tests and build on every push to `main`
and on pull requests.

## Screens

| Route | Screen |
|---|---|
| `/login` | Sign in |
| `/` | Inicio: with a budget, "Vas $ X por encima/por debajo del ritmo" and the period's spending against the planned pace (`budget-status` + `daily-spending`); without one, this month against the same point last month. Also net worth, spending by group, six-month cash flow, upcoming payments and latest movements |
| `/movimientos` | Movements by day, with search and filters in the URL (`q`, `cuenta`, `categoria`, `tipo`, `desde`, `hasta`) and load more |
| `/presupuestos` | Budget of the period (`?periodo=`, `?vista=quincena`): lines by group with today's pace, overspending in red and the linked fund's available money, unbudgeted spending with "Crear presupuesto", "Editar montos" in place and `?linea=` for one line |
| `/cuentas`, `/cuentas/:id` | Net worth, accounts by type, cards with limit, due days and the estimated statement; funds with available money, what they owe to cards and each card's statement share; account detail with its movements, "Conciliar saldo" and, for funds, "Categorías que cubre" (`?cubre=`) |
| `/metas` | Savings goals on an account: progress, suggested monthly contribution, contribution this period (`?meta=`) |
| `/creditos` | Loan cards: installment dots, paid and left, the month's check and the share of income (`?credito=`) |
| `/proximos` | Upcoming payments: recurrences (confirm, "Es este", skip, with undo; `?pago=` to change amount or date) and estimated card payments |
| `/recurrentes` | Recurrence templates: create, edit, pause and delete (`?plantilla=`) |
| `/mas` | Más (reached from the header icon on phones): every section outside the bottom tabs |
| `/ajustes` | Ajustes: budget settings (start day, fixed ramp), links to categories, API keys and the Shortcuts guide; profile, theme, exchange rates, sign out |
| `/ajustes/categorias` | Category tree management |
| `/ajustes/api-keys` | API keys: list (prefix, scopes, last use, expiry), create (the key is shown once) and revoke |
| `/ajustes/atajos` | iPhone Shortcuts guide: "Oye Siri, gasto" and the Apple Pay (Wallet) automation, with copyable values |

Phones show Inicio, Movimientos, the add button, Presupuestos and Cuentas in the bottom tabs;
the desktop sidebar lists every section.

Sheets live in search params so they work on any route and close with the back button:
`?tx=<id>` (movement detail), `?nuevo=gasto|ingreso|transferencia|devolucion` (capture),
`?editar=<id>` (edit) and `?nuevo=transferencia&pagar=<card id>[&desde=<fund id>]` (pay a card:
prefilled with the statement's amount due, or the fund's share of it). Planning screens add
their own (`?linea=`, `?cubre=`, `?meta=`, `?credito=`, `?pago=`, `?plantilla=`).

## Stack

- **React 19 + TypeScript (strict)**, built with **Vite**.
- **React Router 7** (library mode) with real URLs.
- **TanStack Query v5** for all server state. There is no global client store.
- **Plain CSS**: design tokens in `src/shared/ui/tokens.css` and one CSS Module per component.
  Figtree is self-hosted through `@fontsource-variable/figtree`. Charts are small SVG components.
- **Vitest + Testing Library + MSW** for unit and component tests.
- **vite-plugin-pwa** for the manifest and the service worker.

## Architecture

Screaming feature folders: the top level says what the app does.

```
src/
  app/            App root, providers, routes, and the wiring between features
  features/
    auth/         Session, login, protected routes
    dashboard/    Inicio
    budgets/      Presupuestos and the budget settings
    transactions/ Movements list, detail sheet, delete with undo
    quick-entry/  Capture sheet: quick text, split purchases, transfers, edits
    accounts/     Accounts, cards (estimated statements), funds (links, available), net worth, exchange rates
    goals/        Metas
    loans/        Créditos
    upcoming/     Próximos pagos and recurrence templates
    categories/   Category tree, colours and management
    integrations/ API keys and the iPhone Shortcuts guide
    settings/     Más and Ajustes
  shared/
    api/          Typed API client, session, query keys
    ui/           Tokens, global styles and atomic UI (atoms, molecules, organisms)
    lib/          Framework-free helpers (money, dates, storage, theme)
    hooks/        Generic React hooks
  test/           Test setup, MSW handlers backed by an in-memory db, fixtures
```

Rules that keep it predictable:

- **Each feature has `api/`, `model/` and `ui/`.** `api/` holds the TanStack Query hooks,
  `model/` holds pure logic and types (no React, easy to unit-test), `ui/` holds components.
- **Container-presentational.** Route containers fetch data with the query hooks and pass
  plain props to presentational components.
- **Features use each other only through `api/` hooks, `model/` functions and named UI
  exports.** When two features must be connected (pay a card from Cuentas, list an account's
  movements), `src/app` does the wiring through props.

## API client

`src/shared/api` holds a typed [`openapi-fetch`](https://openapi-ts.dev/openapi-fetch/) client.
Its types (`schema.d.ts`) are generated from the API's OpenAPI document and committed:

```bash
pnpm gen:api                         # expects the API checkout at ../finance-tracker-api
API_DIR=/path/to/api pnpm gen:api    # or point to it explicitly
```

The script imports the FastAPI app with `uv` and passes every required setting explicitly
(a throwaway JWT secret, an in-memory database), so it needs no running server and never reads
the API's `.env`.

Authentication: the access token lives only in memory and the refresh token in
`localStorage`. A middleware adds the bearer header; on a 401 it refreshes once (shared by
concurrent requests, serialized across tabs with the Web Locks API) and replays the request.
If the refresh is rejected, the session ends and the app returns to `/login`.

Quick text in the capture sheet ("45k almuerzo visa") is parsed locally by a copy of the API's
quick-entry rules (`src/features/quick-entry/model/quick-text.ts`), so it fills the form
instantly and offline. The API's parser (`POST /v1/quick-entries`, used by the iPhone
Shortcuts) is the source of truth; `POST /v1/quick-entries/preview` is available if the app
switches to it later.

## Planning

Planning never touches the ledger and the client never recalculates it: pace, available money,
progress, installments and statements come from the API (`/v1/reports/budget-status`,
`/funds`, `/card-statements`, `/upcoming`, `/goals`, `/loans`), and `model/` only turns them
into text. Only confirming a recurrence writes a movement. Planning writes call
`invalidatePlanning` (reports, goals, loans, recurrences); ledger writes call
`invalidateLedger`, which also refreshes goals and loans.

## Money and dates

- Amounts travel as decimal strings (`"45000"`, `"12.50"`). The app converts them to integer
  minor units (`bigint`) and never adds floats. `parseAmount` reads what people type
  ("45k", "1.250.000", "12,99").
- Dates are plain `YYYY-MM-DD` strings in the `America/Bogota` time zone. Never parse them
  with `new Date('YYYY-MM-DD')`, which reads them as UTC midnight and shifts the day.

## PWA

The app is installable. The service worker precaches the app shell and serves it for every
route; API requests (`/v1`) are always network-only, so nothing is written offline. When a new
version is deployed, the app shows a toast to reload instead of reloading mid-entry.

## Deployment

`vercel.json` rewrites every path to `index.html` so client-side routes work on reload
(static files such as `sw.js` and the manifest are served first).
