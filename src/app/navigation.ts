import type { MoreItem } from '@/features/settings/ui/MorePage'
import type { NavItem } from '@/shared/ui/organisms/AppShell'

const HOME: NavItem = { to: '/', label: 'Inicio', icon: 'home', end: true }
const MOVEMENTS: NavItem = { to: '/movimientos', label: 'Movimientos', icon: 'list' }
const BUDGETS: NavItem = { to: '/presupuestos', label: 'Presupuestos', icon: 'pie' }
const ACCOUNTS: NavItem = { to: '/cuentas', label: 'Cuentas', icon: 'wallet' }
const GOALS: NavItem = { to: '/metas', label: 'Metas', icon: 'target' }
const SETTINGS: NavItem = { to: '/ajustes', label: 'Ajustes', icon: 'sliders' }

export const sidebarNav: NavItem[] = [HOME, MOVEMENTS, BUDGETS, ACCOUNTS, GOALS, SETTINGS]
export const tabNav: [NavItem[], NavItem[]] = [
  [HOME, MOVEMENTS],
  [BUDGETS, ACCOUNTS],
]

/** The "Más" hub (phones reach it from the header icon): every section outside the tabs. */
export const moreNav: MoreItem[] = [
  { ...GOALS, description: 'Ahorro por objetivo, con aporte sugerido' },
  { ...SETTINGS, description: 'Presupuesto, categorías, API keys, tasas de cambio y tema' },
]
