import { Navigate, useLocation, useNavigate } from 'react-router'
import { describeError } from '@/shared/api/errors'
import { useLogin } from '../api/queries'
import { useSessionStatus } from '../api/session'
import { LoginForm } from './LoginForm'

interface FromState {
  from?: { pathname: string; search?: string }
}

export function LoginPage() {
  const status = useSessionStatus()
  const location = useLocation()
  const navigate = useNavigate()
  const login = useLogin()
  const from = (location.state as FromState | null)?.from
  const target = from ? `${from.pathname}${from.search ?? ''}` : '/'

  if (status === 'authenticated' && !login.isPending) return <Navigate to={target} replace />

  return (
    <LoginForm
      pending={login.isPending}
      error={login.error ? describeError(login.error) : null}
      onSubmit={(email, password) =>
        login.mutate({ email, password }, { onSuccess: () => void navigate(target, { replace: true }) })
      }
    />
  )
}
