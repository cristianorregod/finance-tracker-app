import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { bootstrapSession } from '@/shared/api/session'
import { Button } from '@/shared/ui/atoms/Button'
import { Brand } from '@/shared/ui/atoms/Logo'
import { useSessionStatus } from '../api/session'
import styles from './RequireAuth.module.css'

/** Renders its children only with an authenticated session; otherwise sends to /login. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const status = useSessionStatus()
  const location = useLocation()

  if (status === 'authenticated') return children
  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: { pathname: location.pathname, search: location.search } }} />
  }
  return (
    <div className={styles.splash} aria-busy={status === 'loading'}>
      <Brand />
      {status === 'unreachable' ? (
        <>
          <p className={styles.message}>No pudimos conectar con el servidor. Revisa tu conexión.</p>
          <Button onClick={() => void bootstrapSession()}>Reintentar</Button>
        </>
      ) : (
        <p className={styles.message}>Cargando…</p>
      )}
    </div>
  )
}
