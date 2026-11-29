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
pnpm build               # production build
```

Before every commit run `pnpm lint && pnpm typecheck && pnpm test --run && pnpm build`.

## Architecture rules

- **Feature folders** under `src/features/<feature>/` with `api/` (TanStack Query hooks),
  `model/` (pure TypeScript: logic, types, no React) and `ui/` (components).
- **Container-presentational.** Route containers call the query hooks; presentational
  components only receive props and render.
- **Shared code** lives in `src/shared`: `ui/` for tokens and atomic UI, `lib/` for
  framework-free helpers.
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

## Language

Code, identifiers, comments, commits and docs are in English. All user-facing copy is in
Spanish (Colombia). Commits follow Conventional Commits.

## Data hygiene

The repository is public. Use generic sample data only (`dev@example.com`, "Banco A",
"Tarjeta Visa"). Never commit `.env` files, real names or real balances.
