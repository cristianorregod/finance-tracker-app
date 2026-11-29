import type { Account, CategoryGroup, CreateLoanBody, Loan, LoanList, UpdateLoanBody } from '@/shared/api/types'
import { formatDayMonth, formatMonthName, formatMonthYear, isISODate } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatAmountInput, formatMoney, type Minor, parseAmount, toDecimalString, toMinor } from '@/shared/lib/money'
import { normalizeText } from '@/shared/lib/text'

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

export interface LoanCategoryGroup {
  id: number
  name: string
  options: { id: number; name: string }[]
}

/**
 * The categories an installment can be recorded in: expense categories inside a group, with
 * the "Créditos" group first.
 */
export function loanCategories(groups: CategoryGroup[]): LoanCategoryGroup[] {
  const options = groups
    .filter((group) => group.kind === 'expense' && !group.is_archived)
    .map((group) => ({
      id: group.id,
      name: group.name,
      options: group.children.filter((child) => !child.is_archived).map((child) => ({ id: child.id, name: child.name })),
    }))
    .filter((group) => group.options.length > 0)
  const credits = (group: { name: string }) => normalizeText(group.name) === 'creditos'
  return [...options.filter(credits), ...options.filter((group) => !credits(group))]
}

/** Accounts that can pay installments: active accounts in the base currency. */
export function payingAccounts(accounts: Account[]): Account[] {
  return accounts.filter((account) => !account.is_archived && account.currency === BASE_CURRENCY)
}

export interface LoanFormValues {
  name: string
  installmentAmount: string
  installmentsTotal: string
  firstDueOn: string
  categoryId: string
  accountId: string
  addToUpcoming: boolean
}

export type LoanFormErrors = Partial<Record<keyof LoanFormValues, string>>

export const MAX_LOAN_NAME = 60
export const MAX_INSTALLMENTS = 600

export function emptyLoanForm(): LoanFormValues {
  return {
    name: '',
    installmentAmount: '',
    installmentsTotal: '',
    firstDueOn: '',
    categoryId: '',
    accountId: '',
    addToUpcoming: true,
  }
}

export function loanFormFrom(loan: Loan): LoanFormValues {
  return {
    name: loan.name,
    installmentAmount: formatAmountInput(m(loan.installment_amount), BASE_CURRENCY),
    installmentsTotal: String(loan.installments_total),
    firstDueOn: loan.first_due_on,
    categoryId: String(loan.category_id),
    accountId: loan.account_id ? String(loan.account_id) : '',
    addToUpcoming: false,
  }
}

export function validateLoanForm(values: LoanFormValues, creating: boolean): LoanFormErrors {
  const errors: LoanFormErrors = {}
  const name = values.name.trim()
  if (!name) errors.name = 'Escribe un nombre.'
  else if (name.length > MAX_LOAN_NAME) errors.name = `Máximo ${MAX_LOAN_NAME} caracteres.`
  const amount = parseAmount(values.installmentAmount, BASE_CURRENCY)
  if (amount === null || amount <= 0n) errors.installmentAmount = 'Escribe una cuota mayor que cero.'
  const total = Number(values.installmentsTotal.trim())
  if (!/^\d+$/.test(values.installmentsTotal.trim()) || total < 1 || total > MAX_INSTALLMENTS) {
    errors.installmentsTotal = `Entre 1 y ${MAX_INSTALLMENTS} cuotas.`
  }
  if (!isISODate(values.firstDueOn)) errors.firstDueOn = 'Elige la fecha de la primera cuota.'
  if (!values.categoryId) errors.categoryId = 'Elige la categoría de las cuotas.'
  if (creating && values.addToUpcoming && !values.accountId) {
    errors.accountId = 'Para agregarlo a próximos pagos, elige la cuenta que paga.'
  }
  return errors
}

function common(values: LoanFormValues) {
  return {
    name: values.name.trim(),
    installment_amount: toDecimalString(parseAmount(values.installmentAmount, BASE_CURRENCY) ?? 0n, BASE_CURRENCY),
    installments_total: Number(values.installmentsTotal.trim()),
    first_due_on: values.firstDueOn,
    category_id: Number(values.categoryId),
    account_id: values.accountId ? Number(values.accountId) : null,
  }
}

export function toCreateLoanBody(values: LoanFormValues): CreateLoanBody {
  return { ...common(values), add_to_upcoming: values.addToUpcoming }
}

export function toUpdateLoanBody(values: LoanFormValues): UpdateLoanBody {
  return common(values)
}
