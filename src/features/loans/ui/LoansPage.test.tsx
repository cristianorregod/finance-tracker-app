import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { seedLoanRecipe } from '@/test/recipes'
import { renderApp } from '@/test/render'

describe('loans', () => {
  it('shows installments, what is left and the month check (recetario 4.5)', async () => {
    seedLoanRecipe()
    renderApp({ route: '/creditos' })

    expect(await screen.findByRole('heading', { name: '$ 1.200.000 al mes en cuotas' })).toBeInTheDocument()
    expect(screen.getByText('1 crédito · 24 % de tu ingreso mensual promedio')).toBeInTheDocument()
    const card = screen.getByRole('region', { name: 'Crédito vehículo' })
    expect(within(card).getByRole('img', { name: '27 de 60 cuotas pagadas' })).toBeInTheDocument()
    expect(within(card).getByText('pagadas').previousSibling).toHaveTextContent('27')
    expect(within(card).getByText('faltan').previousSibling).toHaveTextContent('33')
    expect(within(card).getByText('última cuota').previousSibling).toHaveTextContent('ago 2029')
    expect(within(card).getByText('Cuota de noviembre registrada')).toBeInTheDocument()
    expect(
      within(card).getByText(
        'Próxima cuota el 5 dic · cuota 28 de 60. Por pagar aprox. $ 39.600.000. Vehículo · Banco A.',
      ),
    ).toBeInTheDocument()
  })

  it('warns when this month’s installment is missing', async () => {
    seedLoanRecipe({ registered: false })
    renderApp({ route: '/creditos' })
    expect(await screen.findByRole('note')).toHaveTextContent('Cuota de noviembre sin registrar')
  })

  it('is reachable from Más', async () => {
    const { user } = renderApp({ route: '/mas' })
    const menu = await screen.findByRole('navigation', { name: 'Más secciones' })
    await user.click(within(menu).getByRole('link', { name: /Créditos/ }))
    expect(await screen.findByRole('heading', { name: 'Créditos', level: 1 })).toBeInTheDocument()
  })
})
