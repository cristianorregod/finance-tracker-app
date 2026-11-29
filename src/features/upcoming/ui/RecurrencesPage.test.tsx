import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { db } from '@/test/db'
import { seedLoanRecipe } from '@/test/recipes'
import { renderApp } from '@/test/render'

describe('recurrence templates', () => {
  it('lists the templates with their schedule (a loan added to upcoming payments)', async () => {
    seedLoanRecipe()
    db.recurrences = [
      {
        id: 92,
        name: 'Crédito vehículo',
        kind: 'expense',
        amount: '1200000',
        currency: 'COP',
        is_estimate: false,
        account_id: 1,
        to_account_id: null,
        category_id: 81,
        description: null,
        payee: null,
        frequency: 'monthly',
        anchor_on: '2024-09-05',
        ends_on: '2029-08-05',
        days_of_month: [5],
        loan_id: 70,
        is_active: true,
        next_due_on: '2026-12-05',
      },
    ]
    renderApp({ route: '/recurrentes' })
    expect(await screen.findByText('Crédito vehículo')).toBeInTheDocument()
    expect(screen.getByText('Mensual · día 5 · Banco A · Próximo: 5 dic')).toBeInTheDocument()
    expect(screen.getByText('$ 1.200.000')).toBeInTheDocument()
  })

  it('is reachable from Próximos pagos', async () => {
    const { user } = renderApp({ route: '/proximos' })
    await user.click(await screen.findByRole('link', { name: 'Plantillas' }))
    expect(await screen.findByRole('heading', { name: 'Pagos recurrentes', level: 1 })).toBeInTheDocument()
  })
})
