import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/test/db'
import { makeTransaction } from '@/test/fixtures'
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
    renderApp({ route: '/' })
    expect(await screen.findByText('$ 7.412.025')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Patrimonio/ })).toHaveAttribute('href', '/cuentas')

    const groups = (await screen.findByRole('heading', { name: 'Gasto por grupo' })).closest('section')!
    expect(within(groups).getByText('Alimentación')).toBeInTheDocument()
    expect(within(groups).getByText('$ 212.611')).toBeInTheDocument()

    const payments = screen.getByRole('heading', { name: 'Próximos pagos' }).closest('section')!
    const visa = within(payments).getByRole('link', { name: /Pago Tarjeta Visa/ })
    expect(visa).toHaveTextContent('5dic')
    expect(visa).toHaveTextContent('Corte 20 · deuda actual')
    expect(visa).toHaveTextContent('$ 1.850.000')

    const recent = screen.getByRole('heading', { name: 'Últimos movimientos' }).closest('section')!
    expect(await within(recent).findByText('Café')).toBeInTheDocument()
    expect(within(recent).getByRole('link', { name: 'Ver todos' })).toHaveAttribute('href', '/movimientos')
    expect(screen.getByRole('img', { name: /Gasto acumulado de este mes/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Ingresos y gastos de 6 meses' })).toBeInTheDocument()
  })
})
