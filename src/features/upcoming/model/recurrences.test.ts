import { describe, expect, it } from 'vitest'
import type { Recurrence } from '@/shared/api/types'
import {
  emptyRecurrenceForm,
  recurrenceFormFrom,
  recurrenceRow,
  scheduleLabel,
  toCreateRecurrenceBody,
  toUpdateRecurrenceBody,
  validateRecurrenceForm,
} from './recurrences'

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

  it('builds the fortnightly salary of recetario 4.6', () => {
    const values = {
      ...emptyRecurrenceForm('2026-11-15'),
      kind: 'income' as const,
      name: 'Salario',
      amount: '2,5m',
      accountId: '1',
      categoryId: '11',
      frequency: 'semimonthly' as const,
      firstDay: '15',
      secondDay: '31',
    }
    expect(validateRecurrenceForm(values, 'COP')).toEqual({})
    expect(toCreateRecurrenceBody(values, 'COP')).toEqual({
      name: 'Salario',
      kind: 'income',
      amount: '2500000',
      is_estimate: false,
      account_id: 1,
      to_account_id: null,
      category_id: 11,
      frequency: 'semimonthly',
      anchor_on: '2026-11-15',
      ends_on: null,
      days_of_month: [15, 31],
    })
    // Back from the API and paused, a weekly change drops the days of the month.
    const edited = { ...recurrenceFormFrom(salary), frequency: 'weekly' as const, isActive: false }
    expect(toUpdateRecurrenceBody(edited, 'COP')).toMatchObject({ days_of_month: [], is_active: false })
  })

  it('validates the template', () => {
    const base = { ...emptyRecurrenceForm('2026-11-15'), name: 'Aporte', amount: '1000000', accountId: '1' }
    expect(validateRecurrenceForm({ ...base, kind: 'transfer', toAccountId: '1' }, 'COP')).toEqual({
      toAccountId: 'Elige dos cuentas distintas.',
    })
    expect(validateRecurrenceForm({ ...base, frequency: 'semimonthly', firstDay: '15', secondDay: '15', categoryId: '21' }, 'COP')).toEqual({
      firstDay: 'Escribe dos días distintos.',
    })
    expect(validateRecurrenceForm({ ...base, categoryId: '', endsOn: '2026-11-01' }, 'COP')).toEqual({
      categoryId: 'Elige una categoría.',
      endsOn: 'Debe ser igual o posterior a la primera fecha.',
    })
  })
})
