import { describe, expect, it } from 'vitest'
import { db } from '@/test/db'
import { seedUpcomingRecipe } from '@/test/recipes'
import { upcomingRow, upcomingSummary } from './upcoming'

const names: Record<number, string> = { 1: 'Banco A', 4: 'Tarjeta Visa' }
const accountName = (id: number) => names[id]

describe('upcoming payments', () => {
  it('describes each item: overdue, installments, matches, estimates and card statements', () => {
    seedUpcomingRecipe()
    expect(db.upcoming.map((item) => upcomingRow(item, accountName))).toEqual([
      expect.objectContaining({ key: '91:2026-11-25', day: 25, month: 'nov', title: 'Arriendo', meta: 'Atrasado · Banco A', amount: '$ 2.000.000', overdue: true }),
      expect.objectContaining({
        title: 'Salario',
        amount: '+$ 2.500.000',
        income: true,
        match: 'Parece registrado: Salario · 30 nov · $ 2.500.000',
      }),
      expect.objectContaining({ title: 'Crédito vehículo', meta: 'Cuota 28 de 60 · Banco A' }),
      expect.objectContaining({
        key: 'card:4:2026-12-05',
        title: 'Pago Tarjeta Visa',
        meta: 'Extracto del 20 nov (estimado) · Tarjeta Visa',
        amount: '$ 1.610.000',
      }),
      expect.objectContaining({ title: 'Servicios', amount: '≈ $ 180.000', match: null }),
    ])
    expect(upcomingSummary(db.upcoming)).toBe('5 pendientes · 1 atrasado')
  })
})
