import { Navigate, type RouteObject } from 'react-router'
import { LoginPage } from '@/features/auth/ui/LoginPage'
import { RequireAuth } from '@/features/auth/ui/RequireAuth'
import { BudgetsPage } from '@/features/budgets/ui/BudgetsPage'
import { CategoriesPage } from '@/features/categories/ui/CategoriesPage'
import { GoalsPage } from '@/features/goals/ui/GoalsPage'
import { LoansPage } from '@/features/loans/ui/LoansPage'
import { RecurrencesPage } from '@/features/upcoming/ui/RecurrencesPage'
import { ApiKeysPage } from '@/features/integrations/ui/ApiKeysPage'
import { ShortcutsGuidePage } from '@/features/integrations/ui/ShortcutsGuidePage'
import { MorePage } from '@/features/settings/ui/MorePage'
import { SettingsPage } from '@/features/settings/ui/SettingsPage'
import { MovementsPage } from '@/features/transactions/ui/MovementsPage'
import { AccountDetailRoute, AccountsRoute } from './AccountRoutes'
import { AppLayout } from './AppLayout'
import { DashboardRoute, UpcomingRoute } from './PlanningRoutes'
import { moreNav } from './navigation'

export const appRoutes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <DashboardRoute /> },
      { path: 'cuentas', element: <AccountsRoute /> },
      { path: 'movimientos', element: <MovementsPage /> },
      { path: 'cuentas/:id', element: <AccountDetailRoute /> },
      { path: 'presupuestos', element: <BudgetsPage /> },
      { path: 'metas', element: <GoalsPage /> },
      { path: 'creditos', element: <LoansPage /> },
      { path: 'proximos', element: <UpcomingRoute /> },
      { path: 'recurrentes', element: <RecurrencesPage /> },
      { path: 'mas', element: <MorePage items={moreNav} /> },
      { path: 'ajustes', element: <SettingsPage /> },
      { path: 'ajustes/categorias', element: <CategoriesPage /> },
      { path: 'ajustes/api-keys', element: <ApiKeysPage /> },
      { path: 'ajustes/atajos', element: <ShortcutsGuidePage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]
