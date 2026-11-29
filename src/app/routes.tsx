import { Navigate, type RouteObject } from 'react-router'
import { LoginPage } from '@/features/auth/ui/LoginPage'
import { RequireAuth } from '@/features/auth/ui/RequireAuth'
import { MorePage } from '@/features/settings/ui/MorePage'
import { MovementsPage } from '@/features/transactions/ui/MovementsPage'
import { AccountDetailRoute, AccountsRoute } from './AccountRoutes'
import { AppLayout } from './AppLayout'
import { WelcomePage } from './WelcomePage'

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
      { index: true, element: <WelcomePage /> },
      { path: 'cuentas', element: <AccountsRoute /> },
      { path: 'movimientos', element: <MovementsPage /> },
      { path: 'cuentas/:id', element: <AccountDetailRoute /> },
      { path: 'mas', element: <MorePage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]
