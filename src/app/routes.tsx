import { Navigate, type RouteObject } from 'react-router'
import { LoginPage } from '@/features/auth/ui/LoginPage'
import { RequireAuth } from '@/features/auth/ui/RequireAuth'
import { MorePage } from '@/features/settings/ui/MorePage'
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
      { path: 'mas', element: <MorePage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]
