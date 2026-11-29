import { Navigate, type RouteObject } from 'react-router'
import { LoginPage } from '@/features/auth/ui/LoginPage'
import { RequireAuth } from '@/features/auth/ui/RequireAuth'
import { WelcomePage } from './WelcomePage'

export const appRoutes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <WelcomePage />
      </RequireAuth>
    ),
  },
  { path: '*', element: <Navigate to="/" replace /> },
]
