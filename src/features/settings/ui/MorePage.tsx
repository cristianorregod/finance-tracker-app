import { useLogout, useMe } from '@/features/auth/api/queries'
import { Button } from '@/shared/ui/atoms/Button'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { Panel } from '@/shared/ui/molecules/Panel'
import { ThemeToggle } from '@/shared/ui/molecules/ThemeToggle'
import styles from './MorePage.module.css'

const ROLE_LABELS: Record<string, string> = { ADMIN: 'Administrador', USER: 'Usuario' }

/** Más / Ajustes: profile, theme and sign out. */
export function MorePage() {
  const me = useMe()
  const logout = useLogout()
  const user = me.data

  return (
    <>
      <PageHeader
        title="Ajustes"
        sub={user ? `Moneda base ${user.base_currency} · zona horaria ${user.timezone}` : undefined}
      />
      <div className={styles.grid}>
        <Panel title="Perfil">
          {user ? (
            <>
              <div className={styles.kv}>
                <span>Nombre</span>
                <b>{user.name}</b>
              </div>
              <div className={styles.kv}>
                <span>Correo</span>
                <b>{user.email}</b>
              </div>
              <div className={styles.kv}>
                <span>Rol</span>
                <b>{ROLE_LABELS[user.role] ?? user.role}</b>
              </div>
            </>
          ) : (
            <p className="muted">Cargando…</p>
          )}
          <div className={styles.actions}>
            <Button variant="danger" onClick={() => logout.mutate()} disabled={logout.isPending}>
              Cerrar sesión
            </Button>
          </div>
        </Panel>
        <Panel title="Tema">
          <ThemeToggle />
          <p className={styles.note}>“Sistema” sigue la apariencia de tu dispositivo.</p>
        </Panel>
      </div>
    </>
  )
}
