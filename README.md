# Finance Tracker App

A personal finance management SPA built with React and Vite. Track accounts, budgets, and transactions with visual charts and a clean dashboard.

![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react) ![Vite](https://img.shields.io/badge/Vite-6.0-646CFF?logo=vite) ![TailwindCSS](https://img.shields.io/badge/Tailwind-3.4-38BDF8?logo=tailwindcss)

---

## Features

- **Dashboard** — Monthly income vs. expenses chart and expense-by-category chart, recent transactions summary, budget overview
- **Accounts** — Create, view details, and edit bank accounts and wallets. Tracks current balance, income, expenses, and transfers per account
- **Budgets** — Create and edit budgets with spending progress tracking and remaining balance indicators
- **Transactions** — Create, list, and edit transactions (income, expense, savings, transfer) with filtering by period
- **Authentication** — JWT-based login with automatic session expiry detection. Expired tokens are caught on startup before any API call is made

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 18 + Vite 6 (SWC) |
| State | Redux Toolkit + React Query v3 |
| Styling | Tailwind CSS + Material Tailwind |
| Forms | React Hook Form |
| Charts | ApexCharts |
| Notifications | Sonner |
| Routing | React Router v7 |
| Package manager | pnpm |

---

## Prerequisites

- Node.js 18+
- pnpm
- The [backend API](https://github.com/cristianorregod/finance-tracker-api) running and accessible

---

## Getting Started

**1. Install dependencies**
```bash
pnpm install
```

**2. Configure environment**
```bash
cp .env.example .env
```

Edit `.env` and set your backend URL:
```env
VITE_API_URL=http://127.0.0.1:8000
```

**3. Start the dev server**
```bash
pnpm dev
```

The app will be available at `http://localhost:5173`. The backend API must be running at the configured `VITE_API_URL`.

---

## Available Scripts

```bash
pnpm dev        # Start development server with HMR
pnpm build      # Build for production → /dist
pnpm preview    # Serve the production build locally
pnpm lint       # Run ESLint
```

---

## Project Structure

```
src/
├── modules/          # Feature modules (each has api/ slice/ hooks/ ui/)
│   ├── accounts/
│   ├── budgets/
│   ├── transactions/
│   ├── dashboard/
│   └── login/
├── shared/
│   ├── api/          # apiFetch wrapper (auth token injection, 401 handling)
│   ├── components/   # Reusable UI components
│   ├── containers/   # Layout, Sidebar, ProtectedRoutes
│   ├── helpers/      # Utilities (currency, date, constants, token validation)
│   └── services/     # Chart and account service logic
├── routes/           # AppRouter
└── store/            # Redux store setup
```

---

## Deployment

The app is configured for deployment on **Vercel**. The `vercel.json` rewrites all routes to `index.html` for client-side routing to work correctly.

```bash
pnpm build   # generates /dist
```

Deploy the `/dist` folder or connect the repository directly to Vercel. Set the `VITE_API_URL` environment variable in the Vercel project settings pointing to your production backend.

---

## Currency

All monetary values are displayed in **Colombian Pesos (COP)** using `Intl.NumberFormat` with the `es-CO` locale.
