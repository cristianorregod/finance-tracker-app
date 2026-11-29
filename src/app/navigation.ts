import type { NavItem } from '@/shared/ui/organisms/AppShell'

const HOME: NavItem = { to: '/', label: 'Inicio', icon: 'home', end: true }
const ACCOUNTS: NavItem = { to: '/cuentas', label: 'Cuentas', icon: 'wallet' }
const SETTINGS: NavItem = { to: '/mas', label: 'Ajustes', icon: 'sliders' }
const MORE: NavItem = { to: '/mas', label: 'Más', icon: 'grid' }

export const sidebarNav: NavItem[] = [HOME, ACCOUNTS, SETTINGS]
export const tabNav: [NavItem[], NavItem[]] = [[HOME], [ACCOUNTS, MORE]]
