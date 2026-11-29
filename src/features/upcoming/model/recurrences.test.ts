import { describe, expect, it } from 'vitest'
import type { Recurrence } from '@/shared/api/types'
import { recurrenceRow, scheduleLabel } from './recurrences'

const salary: Recurrence = {
  id: 90,
  name: 'Salario',
  kind: 'income',
  amount: '2500000',
  currency: 'COP',
  is_estimate: false,
  account_id: 1,
  to_account_id: null,
  category_id: 11,
  description: null,
  payee: null,
  frequency: 'semimonthly',
  anchor_on: '2026-11-15',
  ends_on: null,
  days_of_month: [15, 31],
  loan_id: null,
  is_active: true,
  next_due_on: '2026-11-30',
}

describe('recurrence templates', () => {
  it('describes the schedule of each frequency', () => {
    expect(scheduleLabel(salary)).toBe('Quincenal · días 15 y último')
    expect(scheduleLabel({ ...salary, frequency: 'monthly', days_of_month: [5] })).toBe('Mensual · día 5')
    expect(scheduleLabel({ ...salary, frequency: 'weekly', days_of_month: [], anchor_on: '2026-11-27' })).toBe(
      'Semanal · los viernes',
    )
    expect(scheduleLabel({ ...salary, frequency: 'biweekly', days_of_month: [], anchor_on: '2026-11-30' })).toBe(
      'Cada dos semanas · los lunes',
    )
    expect(scheduleLabel({ ...salary, frequency: 'yearly', days_of_month: [], anchor_on: '2027-03-15' })).toBe('Anual · 15 mar')
  })

  it('reads a template as a row', () => {
    const name = (id: number) => ({ 1: 'Banco A', 5: 'Fondo de mercado' })[id]
    expect(recurrenceRow(salary, name)).toEqual({
      title: 'Salario',
      meta: 'Quincenal · días 15 y último · Banco A · Próximo: 30 nov',
      amount: '+$ 2.500.000',
      income: true,
    })
    const contribution = { ...salary, kind: 'transfer' as const, to_account_id: 5, category_id: null, is_active: false }
    expect(recurrenceRow({ ...contribution, is_estimate: true }, name)).toMatchObject({
      meta: 'Quincenal · días 15 y último · Banco A → Fondo de mercado · Pausada',
      amount: '≈ $ 2.500.000',
    })
  })
})
