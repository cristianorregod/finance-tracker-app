import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { THEME_KEY } from '@/shared/lib/theme'
import { renderApp } from '@/test/render'

describe('app shell', () => {
  it('shows the sidebar and the bottom tabs with the active section', async () => {
    renderApp({ route: '/mas' })
    expect(await screen.findByRole('heading', { name: 'Ajustes' })).toBeInTheDocument()
    const sidebar = screen.getByRole('navigation', { name: 'Secciones' })
    expect(within(sidebar).getByRole('link', { name: 'Ajustes' })).toHaveClass('active')
    const tabs = screen.getByRole('navigation', { name: 'Navegación principal' })
    expect(within(tabs).getByRole('link', { name: 'Más' })).toHaveClass('active')
    expect(within(tabs).getByRole('link', { name: 'Inicio' })).not.toHaveClass('active')
  })

  it('switches and remembers the theme', async () => {
    const { user } = renderApp({ route: '/mas' })
    const toggles = await screen.findAllByRole('group', { name: 'Tema' })
    await user.click(within(toggles[0]!).getByRole('button', { name: 'Oscuro' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')

    await user.click(within(toggles[0]!).getByRole('button', { name: 'Sistema' }))
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })

  it('shows the profile', async () => {
    renderApp({ route: '/mas' })
    expect(await screen.findByText('dev@example.com', { selector: 'b' })).toBeInTheDocument()
    expect(screen.getByText('Moneda base COP · zona horaria America/Bogota')).toBeInTheDocument()
  })
})
