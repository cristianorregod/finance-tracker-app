import { describe, expect, it } from 'vitest'
import { db } from '@/test/db'
import { computeLoan, loanList } from '@/test/loans'
import { seedLoanRecipe } from '@/test/recipes'
import { installmentRows, loansSub, loansTitle, loanView } from './loans'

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
