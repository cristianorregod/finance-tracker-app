/** The loan figures the API computes, for the in-memory db (see docs/design §3 Créditos). */
import type { Loan, LoanList } from '@/shared/api/types'
import { addMonths } from '@/shared/lib/dates'
import { BASE_CURRENCY, toDecimalString, toMinor } from '@/shared/lib/money'
import { categoryName } from './budgets'
import { db } from './db'

export interface StoredLoan {
  id: number
  name: string
  installment_amount: string
  installments_total: number
  first_due_on: string
  category_id: number
  account_id: number | null
  is_archived: boolean
  recurrence_id: number | null
}

const dueOn = (loan: StoredLoan, k: number) => addMonths(loan.first_due_on, k - 1)

export function computeLoan(loan: StoredLoan): Loan {
  let paid = 0
  while (paid < loan.installments_total && dueOn(loan, paid + 1) <= db.today) paid += 1
  const remaining = loan.installments_total - paid
  const lastDue = paid > 0 ? dueOn(loan, paid) : null
  const registered =
    lastDue !== null &&
    db.transactions.some(
      (t) => t.kind === 'expense' && t.category_id === loan.category_id && t.occurred_on.slice(0, 7) === lastDue.slice(0, 7),
    )
  return {
    ...loan,
    category_name: categoryName(loan.category_id),
    paid,
    remaining,
    last_installment_on: dueOn(loan, loan.installments_total),
    pending_amount: toDecimalString(toMinor(loan.installment_amount) * BigInt(remaining)),
    next_installment: remaining > 0 ? { number: paid + 1, due_on: dueOn(loan, paid + 1) } : null,
    last_due: lastDue === null ? null : { number: paid, due_on: lastDue, registered },
  }
}

/** Income of the three complete months before the current one, averaged. */
function averageIncome(): bigint | null {
  const thisMonth = `${db.today.slice(0, 8)}01`
  const from = addMonths(thisMonth, -3)
  let income = 0n
  for (const t of db.transactions) {
    if (t.kind !== 'income' || t.occurred_on < from || t.occurred_on >= thisMonth) continue
    income += toMinor(t.entries[0]?.amount_base ?? '0', BASE_CURRENCY)
  }
  return income > 0n ? income / 3n : null
}

export function loanList(includeArchived: boolean): LoanList {
  const loans = db.loans.filter((loan) => includeArchived || !loan.is_archived).map(computeLoan)
  const monthly = loans
    .filter((loan) => !loan.is_archived && loan.remaining > 0)
    .reduce((sum, loan) => sum + toMinor(loan.installment_amount), 0n)
  const average = averageIncome()
  return {
    currency: BASE_CURRENCY,
    monthly_total: toDecimalString(monthly),
    average_income: average === null ? null : toDecimalString(average),
    income_percent: average === null ? null : Number((monthly * 200n + average) / (2n * average)),
    loans,
  }
}
