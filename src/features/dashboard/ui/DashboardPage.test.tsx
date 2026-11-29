import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/test/db'
import { makeTransaction } from '@/test/fixtures'
import { seedPaceRecipe, visaPayment } from '@/test/recipes'
import { renderApp } from '@/test/render'

const expense = (id: number, date: string, amount: string, categoryId = 32) =>
  makeTransaction({
    id,
    kind: 'expense',
    date,
    description: `Gasto ${id}`,
    categoryId,
    entries: [{ account_id: 4, currency: 'COP', amount: `-${amount}`, amount_base: `-${amount}` }],
  })

describe('dashboard', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-28T15:00:00Z'))
    db.transactions.push(expense(500, '2026-10-10', '100000'), expense(501, '2026-10-30', '900000', 21))
  })
  afterEach(() => vi.useRealTimers())

  it('compares this month with the same point last month', async () => {
    renderApp({ route: '/' })
    // This month: 12.000 + 228.000 + 52.611 − 80.000 = 212.611; October 1–28: 100.000.
    expect(await screen.findByRole('heading', { name: 'Vas $\u00a0113.000 por encima del mes pasado' })).toBeInTheDocument()
    expect(screen.getByText('Noviembre · día 28 de 30. Comparado con el 1 al 28 de octubre.')).toBeInTheDocument()

    const kpis = screen.getByRole('region', { name: 'Cifras del mes' })
    expect(within(kpis).getByText('213 mil')).toBeInTheDocument()
    expect(within(kpis).getByText('100 mil')).toBeInTheDocument()
    expect(within(kpis).getByText('4,2 M')).toBeInTheDocument()
  })

  it('shows net worth, spending by group, card payments and recent movements', async () => {
    db.upcoming = [visaPayment]
    renderApp({ route: '/' })
    expect(await screen.findByText('$ 7.412.025')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Patrimonio/ })).toHaveAttribute('href', '/cuentas')

    const groups = (await screen.findByRole('heading', { name: 'Gasto por grupo' })).closest('section')!
    expect(within(groups).getByText('Alimentación')).toBeInTheDocument()
    expect(within(groups).getByText('$ 212.611')).toBeInTheDocument()

    const payments = screen.getByRole('heading', { name: 'Próximos pagos' }).closest('section')!
    const visa = await within(payments).findByRole('group', { name: 'Pago Tarjeta Visa, 5 dic' })
    expect(visa).toHaveTextContent('Extracto del 20 nov (estimado)')
    expect(visa).toHaveTextContent('$ 1.610.000')

    const recent = screen.getByRole('heading', { name: 'Últimos movimientos' }).closest('section')!
    expect(await within(recent).findByText('Café')).toBeInTheDocument()
    expect(within(recent).getByRole('link', { name: 'Ver todos' })).toHaveAttribute('href', '/movimientos')
    expect(screen.getByRole('img', { name: /Gasto acumulado de este mes/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Ingresos y gastos de 6 meses' })).toBeInTheDocument()
  })

  it('measures the period against the budget’s pace (recetario 4.1)', async () => {
    seedPaceRecipe()
    vi.setSystemTime(new Date('2026-11-30T15:00:00Z'))
    renderApp({ route: '/' })

    expect(await screen.findByRole('heading', { name: 'Vas $\u00a0220.000 por encima del ritmo' })).toBeInTheDocument()
    expect(
      await screen.findByText('25 nov – 24 dic · día 6 de 30. El ritmo cuenta los gastos fijos en los primeros 10 días.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ritmo del presupuesto' })).toBeInTheDocument()

    const kpis = screen.getByRole('region', { name: 'Cifras del mes' })
    expect(within(kpis).getByText('2,6 M')).toBeInTheDocument()
    expect(within(kpis).getByText('de 4,9 M presupuestados')).toBeInTheDocument()
    expect(within(kpis).getByText('Disponible')).toBeInTheDocument()
    expect(within(kpis).getByText('para 24 días')).toBeInTheDocument()
    expect(within(kpis).getByText('ninguno')).toBeInTheDocument()
    expect(
      await screen.findByRole('img', {
        name: 'Gasto acumulado del periodo frente al ritmo planeado: 2,6 M hoy, 2,38 M planeado a hoy, 4,9 M de presupuesto',
      }),
    ).toBeInTheDocument()
  })
})
