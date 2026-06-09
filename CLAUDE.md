# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Finance Tracker App** is a single-package React frontend application for tracking personal finances. It's a Vite-based SPA that connects to a Python backend API (running on localhost:8000 by default).

- **Type**: Frontend web application (SPA)
- **Framework**: React 18.3 with Vite 6
- **State Management**: Redux Toolkit + React Query
- **Styling**: Tailwind CSS with Material Tailwind components
- **Auth**: Token-based (Bearer token stored in localStorage)
- **Package Manager**: pnpm

## Essential Commands

```bash
pnpm dev             # Start Vite dev server (hot reload) → http://localhost:5173
pnpm build           # Build production bundle to /dist
pnpm preview         # Preview production build locally
pnpm lint            # Run ESLint
```

## Architecture Overview

### Directory Structure

```
src/
├── modules/          # Feature-based modules (self-contained business domains)
│   ├── dashboard/    # Dashboard/home page, auth state, initial data fetching
│   ├── accounts/     # Account management (CRUD, listing, details)
│   ├── budgets/      # Budget tracking and visualization
│   ├── transactions/ # Transaction management
│   └── login/        # Authentication (login form and API calls)
├── shared/           # Shared across modules
│   ├── components/   # Reusable UI components (Card, Dialog, Chart, etc.)
│   ├── containers/   # Layout wrappers (Layout, Sidebar, ProtectedRoutes, MobileMenu)
│   ├── services/     # Business logic helpers (chart generation, account service)
│   ├── helpers/      # Utility functions (date, currency, constants)
│   ├── hooks/        # Custom React hooks (useIsMobile)
│   └── api/          # HTTP fetch layer (apiFetch wrapper)
├── routes/           # Router configuration (AppRouter.jsx)
├── store/            # Redux store setup
├── assets/           # Static assets
└── index.css         # Global styles (Tailwind imports)
```

### State Management

**Redux Toolkit** manages application state with four main slices:
- `dashboard`: Auth state (isAuthenticated, user, token), UI loading/error flags, categories, dialog state
- `accounts`: List of accounts, selected account, view mode (list/selected/new), account details
- `budgets`: Budget data
- `transactions`: Transaction list, view state

**Key middleware**: `localStorageMiddleware` persists auth state to localStorage.

**React Query v3** (`react-query`, not `@tanstack/react-query`) handles server state for async operations (not Redux).

### API Layer

**apiFetch** (`src/shared/api/apiFetch.js`) is the central HTTP wrapper:
- Automatically injects Bearer token from localStorage
- Reads `VITE_API_URL` from environment variables (defaults to http://127.0.0.1:8000)
- On 401/403: dispatches logout action and redirects to /login
- Returns parsed JSON response or throws error object with `{ status, statusText, data }`

Module-level API files expose methods (e.g., `AccountApi.get()`, `AccountApi.create()`).

### Routing

- **Router**: React Router v7 with BrowserRouter
- **Protected Routes**: ProtectedRoute component checks Redux `dashboard.auth.isAuthenticated`
- **Layout**: Layout wrapper with Sidebar (desktop) + MobileMenu (mobile)
- **Main Routes**:
  - `/login` - Public login page
  - `/` - Protected dashboard/home (displays charts, budgets)
  - `/accounts` - Account list and details
  - `/budgets` - Budget view
  - `/transactions` - Transaction list

### Module Pattern

Each feature module follows this structure:
- **api/**: API methods (e.g., `getById()`, `create()`)
- **slice/**: Redux Toolkit slice (reducers and actions)
- **hooks/**: Custom hooks that orchestrate API calls + Redux dispatch (error handling, loading states)
- **ui/**: React components (views and sub-components)
- **utils/**: Module-specific utilities (optional)

**Example**: `useAccount()` hook calls `AccountApi.get()`, dispatches `setAccounts()`, manages loading/error states, and shows toast notifications.

### Key UI Patterns

- **Toast Notifications**: `sonner` library (`import { toast } from 'sonner'`)
- **Loading State**: Global `isLoading` from Redux; Loader component shown in Layout
- **Charts**: ApexCharts with factory helpers (`chartFactory.js`) for monthly income/expense and expense-by-category
- **Icons**: Heroicons React library
- **Form Handling**: React Hook Form (see CurrencyField, DefaultInput, SelectField components)

### Configuration Files

- **vite.config.js**: Defines path aliases (@/modules, @components, etc.) matching jsconfig.json
- **jsconfig.json**: TypeScript-style path mapping for IDE support
- **tailwind.config.js**: Custom color theme (lemon green palette), Material Tailwind integration
- **eslint.config.js**: ESLint flat config (React/JSX rules, React Hooks rules)
- **.env** / **.env.example**: `VITE_API_URL` (backend API URL)

## Development Setup

A Python backend API must be running at `VITE_API_URL` (defaults to `http://127.0.0.1:8000`). Configure via `.env` file.
