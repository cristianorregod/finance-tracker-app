import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { seedUpcomingRecipe } from '@/test/recipes'
import { renderApp } from '@/test/render'

const row = (name: RegExp) => screen.getByRole('group', { name })

describe('upcoming payments', () => {
  it('lists recurrences and card payments by date, overdue first', async () => {
    seedUpcomingRecipe()
    renderApp({ route: '/proximos' })

    expect(await screen.findByText('5 pendientes · 1 atrasado')).toBeInTheDocument()
    const panel = screen.getByRole('heading', { name: 'Próximos pagos', level: 2 }).closest('section')!
    expect(within(panel).getAllByRole('group').map((group) => group.getAttribute('aria-label'))).toEqual([
      'Arriendo, 25 nov',
      'Salario, 30 nov',
      'Crédito vehículo, 5 dic',
      'Pago Tarjeta Visa, 5 dic',
      'Servicios, 10 dic',
    ])
    expect(within(row(/^Arriendo/)).getByText('Atrasado · Banco A')).toBeInTheDocument()
    expect(within(row(/^Salario/)).getByText('Parece registrado: Salario · 30 nov · $ 2.500.000')).toBeInTheDocument()
    expect(within(row(/^Crédito vehículo/)).getByText('Cuota 28 de 60 · Banco A')).toBeInTheDocument()
    expect(within(row(/^Pago Tarjeta Visa/)).getByText('Extracto del 20 nov (estimado) · Tarjeta Visa')).toBeInTheDocument()
    expect(within(row(/^Servicios/)).getByText('≈ $ 180.000')).toBeInTheDocument()
  })

  it('pays a card statement from its estimated amount due', async () => {
    seedUpcomingRecipe()
    const { user } = renderApp({ route: '/proximos' })
    await user.click(within(await screen.findByRole('group', { name: /^Pago Tarjeta Visa/ })).getByRole('button', { name: 'Pagar' }))
    const sheet = await screen.findByRole('dialog', { name: 'Nuevo movimiento' })
    expect(await within(sheet).findByRole('textbox', { name: 'Monto' })).toHaveValue('1.610.000')
    expect(within(sheet).getByLabelText('Hacia')).toHaveValue('4')
  })

  it('shows the first payments on Inicio with a link to all of them', async () => {
    seedUpcomingRecipe()
    renderApp({ route: '/' })
    const panel = (await screen.findByRole('heading', { name: 'Próximos pagos' })).closest('section')!
    expect(await within(panel).findByRole('group', { name: 'Arriendo, 25 nov' })).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Ver todos' })).toHaveAttribute('href', '/proximos')
  })
})
