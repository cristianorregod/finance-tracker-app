import { describe, expect, it } from 'vitest'
import { db } from '@/test/db'
import { makeCategoryTree } from '@/test/fixtures'
import { computeLoan, loanList } from '@/test/loans'
import { seedLoanRecipe } from '@/test/recipes'
import {
  emptyLoanForm,
  installmentRows,
  loanCategories,
  loansSub,
  loansTitle,
  loanView,
  toCreateLoanBody,
  validateLoanForm,
} from './loans'

describe('loans (recetario 4.5)', () => {
  it('counts installments by calendar and checks this month’s one', () => {
    seedLoanRecipe()
    const loan = computeLoan(db.loans[0]!)
    expect(loan).toMatchObject({ paid: 27, remaining: 33, last_installment_on: '2029-08-05', pending_amount: '39600000' })
    expect(loanView(loan)).toEqual({
      installment: '$ 1.200.000',
      last: 'ago 2029',
      pending: 'Por pagar aprox. $ 39.600.000',
      next: 'Próxima cuota el 5 dic · cuota 28 de 60',
      warning: null,
      check: 'Cuota de noviembre registrada',
    })
    const list = loanList(false)
    expect(loansTitle(list)).toBe('$ 1.200.000 al mes en cuotas')
    expect(loansSub(list)).toBe('1 crédito · 24 % de tu ingreso mensual promedio')
  })

  it('warns when the month’s installment is not recorded', () => {
    seedLoanRecipe({ registered: false })
    expect(loanView(computeLoan(db.loans[0]!))).toMatchObject({ warning: 'Cuota de noviembre sin registrar', check: null })
    db.transactions = []
    expect(loansSub(loanList(false))).toBe('1 crédito · sin ingresos registrados en los últimos 3 meses')
  })

  it('draws one row of dots per year of installments', () => {
    const rows = installmentRows({ paid: 27, installments_total: 60 })
    expect(rows.map((row) => row.length)).toEqual([12, 12, 12, 12, 12])
    expect(rows[2]!.slice(0, 4)).toEqual(['paid', 'paid', 'paid', 'next'])
    expect(rows[4]!.every((state) => state === 'pending')).toBe(true)
    expect(installmentRows({ paid: 3, installments_total: 3 }).flat()).toEqual(['paid', 'paid', 'paid'])
  })
})

describe('loan form', () => {
  it('offers expense categories inside a group, Créditos first', () => {
    const groups = loanCategories(makeCategoryTree())
    expect(groups[0]).toEqual({ id: 80, name: 'Créditos', options: [{ id: 81, name: 'Vehículo' }, { id: 82, name: 'Libre inversión' }] })
    expect(groups.some((group) => group.name === 'Regalos y donaciones' || group.name === 'Ingresos')).toBe(false)
  })

  it('validates and asks for the paying account to add it to upcoming payments', () => {
    expect(validateLoanForm(emptyLoanForm(), true)).toEqual({
      name: 'Escribe un nombre.',
      installmentAmount: 'Escribe una cuota mayor que cero.',
      installmentsTotal: 'Entre 1 y 600 cuotas.',
      firstDueOn: 'Elige la fecha de la primera cuota.',
      categoryId: 'Elige la categoría de las cuotas.',
      accountId: 'Para agregarlo a próximos pagos, elige la cuenta que paga.',
    })
    const values = {
      name: ' Crédito vehículo ',
      installmentAmount: '1,2m',
      installmentsTotal: '60',
      firstDueOn: '2024-09-05',
      categoryId: '81',
      accountId: '1',
      addToUpcoming: true,
    }
    expect(validateLoanForm(values, true)).toEqual({})
    expect(toCreateLoanBody(values)).toEqual({
      name: 'Crédito vehículo',
      installment_amount: '1200000',
      installments_total: 60,
      first_due_on: '2024-09-05',
      category_id: 81,
      account_id: 1,
      add_to_upcoming: true,
    })
  })
})
