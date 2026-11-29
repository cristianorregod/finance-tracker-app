import type { NavItem } from '@/shared/ui/organisms/AppShell'

const HOME: NavItem = { to: '/', label: 'Inicio', icon: 'home', end: true }
const MOVEMENTS: NavItem = { to: '/movimientos', label: 'Movimientos', icon: 'list' }
const ACCOUNTS: NavItem = { to: '/cuentas', label: 'Cuentas', icon: 'wallet' }
const CATEGORIES: NavItem = { to: '/ajustes/categorias', label: 'Categorías', icon: 'tag' }
const SETTINGS: NavItem = { to: '/mas', label: 'Ajustes', icon: 'sliders' }
const MORE: NavItem = { to: '/mas', label: 'Más', icon: 'grid' }

export const sidebarNav: NavItem[] = [HOME, MOVEMENTS, ACCOUNTS, CATEGORIES, SETTINGS]
export const tabNav: [NavItem[], NavItem[]] = [
  [HOME, MOVEMENTS],
  [ACCOUNTS, MORE],
]
