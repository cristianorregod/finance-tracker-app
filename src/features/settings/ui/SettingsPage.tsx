import { Link } from 'react-router'
import { useLogout, useMe } from '@/features/auth/api/queries'
import { useExchangeRates } from '@/features/accounts/api/exchange-rates'
import { BudgetSettingsPanel } from '@/features/budgets/ui/BudgetSettingsPanel'
import { Button } from '@/shared/ui/atoms/Button'
import { Icon } from '@/shared/ui/atoms/Icon'
import { KeyValue } from '@/shared/ui/molecules/KeyValue'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { Panel } from '@/shared/ui/molecules/Panel'
import { ThemeToggle } from '@/shared/ui/molecules/ThemeToggle'
import { ExchangeRatesPanel } from './ExchangeRatesPanel'
import styles from './Settings.module.css'

const ROLE_LABELS: Record<string, string> = { ADMIN: 'Administrador', USER: 'Usuario' }

/** Ajustes: budget settings, categories, API keys, the Shortcuts guide, exchange rates, profile, theme and sign out. */
export function SettingsPage() {
  const me = useMe()
  const logout = useLogout()
  const rates = useExchangeRates('USD')
  const user = me.data

  return (
    <>
      <PageHeader
        title="Ajustes"
        sub={user ? `Moneda base ${user.base_currency} · zona horaria ${user.timezone}` : undefined}
        back={{ to: '/mas', label: 'Más', mobileOnly: true }}
      />
      <Panel className={styles.menu}>
        <nav aria-label="Secciones de ajustes">
          <Link to="/ajustes/categorias">
            <span className={styles.icon}>
              <Icon name="tag" />
            </span>
            <span className={styles.text}>
              <strong>Categorías</strong>
              <span>Grupos, categorías y el color de cada línea</span>
            </span>
            <Icon name="chev" size={18} />
          </Link>
          <Link to="/ajustes/api-keys">
            <span className={styles.icon}>
              <Icon name="key" />
            </span>
            <span className={styles.text}>
              <strong>API keys</strong>
              <span>Claves para registrar gastos desde Atajos de iPhone</span>
            </span>
            <Icon name="chev" size={18} />
          </Link>
          <Link to="/ajustes/atajos">
            <span className={styles.icon}>
              <Icon name="phone" />
            </span>
            <span className={styles.text}>
              <strong>Atajos de iPhone</strong>
              <span>«Oye Siri, gasto» y compras con Apple Pay</span>
            </span>
            <Icon name="chev" size={18} />
          </Link>
        </nav>
      </Panel>
      <div className={styles.grid}>
        <BudgetSettingsPanel />
        <Panel title="Perfil">
          {user ? (
            <>
              <KeyValue label="Nombre">{user.name}</KeyValue>
              <KeyValue label="Correo">{user.email}</KeyValue>
              <KeyValue label="Rol">{ROLE_LABELS[user.role] ?? user.role}</KeyValue>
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
        <ExchangeRatesPanel rates={rates.data} error={rates.error} />
      </div>
    </>
  )
}
