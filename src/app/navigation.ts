import type { MoreItem } from '@/features/settings/ui/MorePage'
import type { NavItem } from '@/shared/ui/organisms/AppShell'

const HOME: NavItem = { to: '/', label: 'Inicio', icon: 'home', end: true }
const MOVEMENTS: NavItem = { to: '/movimientos', label: 'Movimientos', icon: 'list' }
const BUDGETS: NavItem = { to: '/presupuestos', label: 'Presupuestos', icon: 'pie' }
const ACCOUNTS: NavItem = { to: '/cuentas', label: 'Cuentas', icon: 'wallet' }
const GOALS: NavItem = { to: '/metas', label: 'Metas', icon: 'target' }
const LOANS: NavItem = { to: '/creditos', label: 'Créditos', icon: 'bank' }
const UPCOMING: NavItem = { to: '/proximos', label: 'Próximos pagos', icon: 'calendar' }
const SETTINGS: NavItem = { to: '/ajustes', label: 'Ajustes', icon: 'sliders' }

export const sidebarNav: NavItem[] = [HOME, MOVEMENTS, BUDGETS, ACCOUNTS, GOALS, LOANS, UPCOMING, SETTINGS]
export const tabNav: [NavItem[], NavItem[]] = [
  [HOME, MOVEMENTS],
  [BUDGETS, ACCOUNTS],
]

/** The "Más" hub (phones reach it from the header icon): every section outside the tabs. */
export const moreNav: MoreItem[] = [
  { ...GOALS, description: 'Ahorro por objetivo, con aporte sugerido' },
  { ...LOANS, description: 'Lo que se va en cuotas y cuántas faltan' },
  { ...UPCOMING, description: 'Recurrentes y tarjetas por fecha, con confirmar de un toque' },
  {
    to: '/recurrentes',
    label: 'Pagos recurrentes',
    icon: 'repeat',
    description: 'Plantillas de salario, arriendo, suscripciones y aportes',
  },
  { ...SETTINGS, description: 'Presupuesto, categorías, API keys, tasas de cambio y tema' },
]
