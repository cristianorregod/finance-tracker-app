import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { THEME_KEY } from '@/shared/lib/theme'
import { renderApp } from '@/test/render'

describe('app shell', () => {
  it('shows the sidebar and the bottom tabs with the active section', async () => {
    renderApp({ route: '/ajustes' })
    expect(await screen.findByRole('heading', { name: 'Ajustes' })).toBeInTheDocument()
    const sidebar = screen.getByRole('navigation', { name: 'Secciones' })
    expect(within(sidebar).getByRole('link', { name: 'Ajustes' })).toHaveClass('active')
    expect(within(sidebar).getByRole('link', { name: 'Presupuestos' })).toHaveAttribute('href', '/presupuestos')
    const tabs = screen.getByRole('navigation', { name: 'Navegación principal' })
    expect(within(tabs).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Inicio',
      'Movimientos',
      'Presupuestos',
      'Cuentas',
    ])
    expect(within(tabs).getByRole('link', { name: 'Inicio' })).not.toHaveClass('active')
  })

  it('reaches the Más hub from the header of a tab page', async () => {
    const { user } = renderApp({ route: '/movimientos' })
    await user.click(await screen.findByRole('link', { name: 'Más secciones' }))
    expect(await screen.findByRole('heading', { name: 'Más', level: 1 })).toBeInTheDocument()
    const menu = screen.getByRole('navigation', { name: 'Más secciones' })
    await user.click(within(menu).getByRole('link', { name: /Ajustes/ }))
    expect(await screen.findByRole('heading', { name: 'Ajustes', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Más' })).toHaveAttribute('href', '/mas')
  })

  it('switches and remembers the theme', async () => {
    const { user } = renderApp({ route: '/ajustes' })
    const toggles = await screen.findAllByRole('group', { name: 'Tema' })
    await user.click(within(toggles[0]!).getByRole('button', { name: 'Oscuro' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')

    await user.click(within(toggles[0]!).getByRole('button', { name: 'Sistema' }))
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })

  it('shows the profile', async () => {
    renderApp({ route: '/ajustes' })
    expect(await screen.findByText('dev@example.com', { selector: 'b' })).toBeInTheDocument()
    expect(screen.getByText('Moneda base COP · zona horaria America/Bogota')).toBeInTheDocument()
  })
})
