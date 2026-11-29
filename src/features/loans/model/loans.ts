import type { Loan, LoanList } from '@/shared/api/types'
import { formatDayMonth, formatMonthName, formatMonthYear } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatMoney, type Minor, toMinor } from '@/shared/lib/money'

const m = (value: string): Minor => toMinor(value, BASE_CURRENCY)
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** "$ 1.850.000 al mes en cuotas" */
export function loansTitle(list: LoanList): string {
  if (list.loans.length === 0) return 'Créditos'
  return `${formatMoney(m(list.monthly_total))} al mes en cuotas`
}

/** "2 créditos · 18 % de tu ingreso mensual promedio" */
export function loansSub(list: LoanList): string {
  const count = plural(list.loans.length, 'crédito', 'créditos')
  return list.income_percent === null
    ? `${count} · sin ingresos registrados en los últimos 3 meses`
    : `${count} · ${list.income_percent} % de tu ingreso mensual promedio`
}

export type DotState = 'paid' | 'next' | 'pending'

/** One dot per installment, twelve per row (a year of installments per row). */
export function installmentRows(loan: Pick<Loan, 'paid' | 'installments_total'>): DotState[][] {
  const rows: DotState[][] = []
  for (let k = 1; k <= loan.installments_total; k += 1) {
    const state: DotState = k <= loan.paid ? 'paid' : k === loan.paid + 1 ? 'next' : 'pending'
    if ((k - 1) % 12 === 0) rows.push([])
    rows[rows.length - 1]?.push(state)
  }
  return rows
}

export interface LoanView {
  installment: string
  last: string
  pending: string
  /** "Próxima cuota el 5 dic · cuota 28 de 60" */
  next: string
  /** "Cuota de noviembre sin registrar" when the last due installment has no expense. */
  warning: string | null
  /** "Cuota de noviembre registrada" */
  check: string | null
}

export function loanView(loan: Loan): LoanView {
  const month = loan.last_due ? formatMonthName(loan.last_due.due_on).toLowerCase() : ''
  return {
    installment: formatMoney(m(loan.installment_amount)),
    last: formatMonthYear(loan.last_installment_on),
    pending: `Por pagar aprox. ${formatMoney(m(loan.pending_amount))}`,
    next: loan.next_installment
      ? `Próxima cuota el ${formatDayMonth(loan.next_installment.due_on)} · cuota ${loan.next_installment.number} de ${loan.installments_total}`
      : 'Todas las cuotas ya vencieron',
    warning: loan.last_due && !loan.last_due.registered ? `Cuota de ${month} sin registrar` : null,
    check: loan.last_due?.registered ? `Cuota de ${month} registrada` : null,
  }
}
