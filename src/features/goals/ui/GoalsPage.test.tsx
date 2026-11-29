import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { seedGoalRecipe } from '@/test/recipes'
import { renderApp } from '@/test/render'

describe('goals', () => {
  it('shows each goal with its progress, suggestion and contribution (recetario 4.4)', async () => {
    seedGoalRecipe()
    renderApp({ route: '/metas' })
    expect(await screen.findByRole('heading', { name: '$\u00a03.500.000 ahorrados en metas' })).toBeInTheDocument()
    expect(screen.getByText('1 meta')).toBeInTheDocument()
    const card = screen.getByRole('region', { name: 'Ahorro hijo' })
    expect(within(card).getByText('35 %')).toBeInTheDocument()
    expect(within(card).getByRole('meter', { name: 'Avance de Ahorro hijo' })).toHaveAttribute('aria-valuenow', '35')
    expect(within(card).getByText('Ahorrado').nextSibling).toHaveTextContent('$ 3.500.000')
    expect(within(card).getByText('Meta').nextSibling).toHaveTextContent('$ 10.000.000')
    expect(within(card).getByText('Aporte sugerido').nextSibling).toHaveTextContent('$ 500.000 al mes')
    expect(within(card).getByText('Aportado este periodo').nextSibling).toHaveTextContent('$ 0 de $ 500.000')
    expect(within(card).getByText('Hasta dic 2027 · saldo de Ahorro hijo')).toBeInTheDocument()
  })

  it('is reachable from Más', async () => {
    const { user } = renderApp({ route: '/mas' })
    const menu = await screen.findByRole('navigation', { name: 'Más secciones' })
    await user.click(within(menu).getByRole('link', { name: /Metas/ }))
    expect(await screen.findByRole('heading', { name: 'Metas', level: 1 })).toBeInTheDocument()
  })
})
