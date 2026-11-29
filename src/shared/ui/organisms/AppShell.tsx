import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { cx } from '@/shared/lib/cx'
import { Button } from '../atoms/Button'
import { Icon, type IconName } from '../atoms/Icon'
import { Brand } from '../atoms/Logo'
import styles from './AppShell.module.css'

export interface NavItem {
  to: string
  label: string
  icon: IconName
  /** Only active on the exact path (for "/"). */
  end?: boolean
}

interface AppShellProps {
  /** Sidebar entries (desktop). */
  nav: NavItem[]
  /** Bottom tab entries (phones): two on each side of the add button. */
  tabs: [NavItem[], NavItem[]]
  /** Opens the new-movement sheet; the add buttons only show when it is given. */
  onNew?: () => void
  /** Bottom of the sidebar (theme toggle, …). */
  footer?: ReactNode
  children: ReactNode
}

/**
 * Responsive frame: a sidebar from 900px up; on phones, bottom tabs with a central
 * floating add button.
 */
export function AppShell({ nav, tabs, onNew, footer, children }: AppShellProps) {
  const [left, right] = tabs
  // Keep two slots per side so the add button stays centered.
  const side = (items: NavItem[], key: string) => [
    ...items.slice(0, 2).map(tabLink),
    ...Array.from({ length: Math.max(0, 2 - items.length) }, (_, i) => <span key={`${key}${i}`} aria-hidden="true" />),
  ]
  function tabLink(item: NavItem) {
    return (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      className={({ isActive }) => cx(styles.tab, isActive && styles.active)}
    >
      <Icon name={item.icon} />
      <span>{item.label}</span>
    </NavLink>
    )
  }

  return (
    <div className={styles.app}>
      <aside className={styles.side}>
        <Link className={styles.brand} to="/">
          <Brand />
        </Link>
        {onNew ? (
          <Button variant="primary" className={styles.new} onClick={onNew}>
            + Nuevo movimiento
          </Button>
        ) : null}
        <nav className={styles.nav} aria-label="Secciones">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => cx(styles.navLink, isActive && styles.active)}
            >
              <Icon name={item.icon} size={20} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        {footer ? <div className={styles.foot}>{footer}</div> : null}
      </aside>
      <main className={styles.main}>{children}</main>
      <nav className={styles.tabs} aria-label="Navegación principal">
        {side(left, 'l')}
        {onNew ? (
          <button type="button" className={styles.fab} onClick={onNew} aria-label="Nuevo movimiento">
            <Icon name="plus" size={26} />
          </button>
        ) : (
          <span aria-hidden="true" />
        )}
        {side(right, 'r')}
      </nav>
    </div>
  )
}
