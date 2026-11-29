import { describe, expect, it } from 'vitest'
import { db } from '@/test/db'
import { seedUpcomingRecipe } from '@/test/recipes'
import {
  confirmedMessage,
  findOccurrence,
  isRecurrence,
  toConfirmBody,
  upcomingRow,
  upcomingSummary,
  validateConfirmForm,
} from './upcoming'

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

  it('finds the occurrence of the sheet and names the toast', () => {
    seedUpcomingRecipe()
    const salary = findOccurrence(db.upcoming, '90:2026-11-30')
    expect(salary && isRecurrence(salary) ? salary.name : null).toBe('Salario')
    expect(findOccurrence(db.upcoming, '4:2026-12-05')).toBeUndefined()
    expect(confirmedMessage({ name: 'Salario', kind: 'income' })).toBe('Salario registrado')
    expect(confirmedMessage({ name: 'Arriendo', kind: 'expense' })).toBe('Arriendo pagado')
  })

  it('confirms with the amount and date as edited (recetario 4.6, step 2)', () => {
    expect(toConfirmBody({ amount: '2.500.000', date: '2026-11-13', description: '' }, 'COP')).toEqual({
      amount: '2500000',
      occurred_on: '2026-11-13',
    })
    expect(toConfirmBody({ amount: '2,6m', date: '2026-11-13', description: ' Salario y bono ' }, 'COP')).toEqual({
      amount: '2600000',
      occurred_on: '2026-11-13',
      description: 'Salario y bono',
    })
    expect(validateConfirmForm({ amount: '0', date: '', description: '' }, 'COP')).toEqual({
      amount: 'Escribe un monto mayor que cero.',
      date: 'Elige una fecha.',
    })
  })
})
