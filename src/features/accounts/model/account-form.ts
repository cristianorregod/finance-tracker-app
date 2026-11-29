import type { Account, AccountType, CreateAccountBody, UpdateAccountBody } from '@/shared/api/types'
import { formatAmountInput, parseAmount, toDecimalString, toMinor } from '@/shared/lib/money'

export interface AccountFormValues {
  name: string
  type: AccountType
  currency: 'COP' | 'USD'
  institution: string
  color: string
  includeInNetWorth: boolean
  creditLimit: string
  statementDay: string
  paymentDueDay: string
  /** Create only. For cards it is the current debt, typed as a positive amount. */
  openingBalance: string
}

export type AccountFormErrors = Partial<Record<keyof AccountFormValues, string>>

export const MAX_ACCOUNT_NAME = 60
export const MAX_INSTITUTION = 80

export function emptyAccountForm(color: string): AccountFormValues {
  return {
    name: '',
    type: 'checking',
    currency: 'COP',
    institution: '',
    color,
    includeInNetWorth: true,
    creditLimit: '',
    statementDay: '',
    paymentDueDay: '',
    openingBalance: '',
  }
}

export function accountFormFrom(account: Account, fallbackColor: string): AccountFormValues {
  return {
    name: account.name,
    type: account.type,
    currency: account.currency === 'USD' ? 'USD' : 'COP',
    institution: account.institution ?? '',
    color: account.color ?? fallbackColor,
    includeInNetWorth: account.include_in_net_worth,
    creditLimit: account.credit_limit
      ? formatAmountInput(toMinor(account.credit_limit, account.currency), account.currency)
      : '',
    statementDay: account.statement_day ? String(account.statement_day) : '',
    paymentDueDay: account.payment_due_day ? String(account.payment_due_day) : '',
    openingBalance: '',
  }
}

function parseDay(value: string): number | null {
  if (!value.trim()) return null
  const day = Number(value)
  return Number.isInteger(day) && day >= 1 && day <= 31 ? day : NaN
}

export function validateAccountForm(values: AccountFormValues, creating: boolean): AccountFormErrors {
  const errors: AccountFormErrors = {}
  const name = values.name.trim()
  if (!name) errors.name = 'Escribe un nombre.'
  else if (name.length > MAX_ACCOUNT_NAME) errors.name = `Máximo ${MAX_ACCOUNT_NAME} caracteres.`
  if (values.institution.trim().length > MAX_INSTITUTION) {
    errors.institution = `Máximo ${MAX_INSTITUTION} caracteres.`
  }
  if (values.type === 'credit_card') {
    if (values.creditLimit.trim()) {
      const limit = parseAmount(values.creditLimit, values.currency)
      if (limit === null || limit <= 0n) errors.creditLimit = 'Escribe un cupo mayor que cero.'
    }
    if (Number.isNaN(parseDay(values.statementDay))) errors.statementDay = 'Un día entre 1 y 31.'
    if (Number.isNaN(parseDay(values.paymentDueDay))) errors.paymentDueDay = 'Un día entre 1 y 31.'
  }
  if (creating && values.openingBalance.trim()) {
    const opening = parseAmount(values.openingBalance, values.currency)
    if (opening === null) errors.openingBalance = 'Escribe un monto válido.'
  }
  return errors
}

function cardFields(values: AccountFormValues) {
  if (values.type !== 'credit_card') {
    return { credit_limit: null, statement_day: null, payment_due_day: null }
  }
  const limit = values.creditLimit.trim() ? parseAmount(values.creditLimit, values.currency) : null
  return {
    credit_limit: limit === null ? null : toDecimalString(limit, values.currency),
    statement_day: parseDay(values.statementDay),
    payment_due_day: parseDay(values.paymentDueDay),
  }
}

export function toCreateAccountBody(values: AccountFormValues): CreateAccountBody {
  const opening = values.openingBalance.trim() ? parseAmount(values.openingBalance, values.currency) : null
  const signed = opening === null || opening === 0n ? null : values.type === 'credit_card' ? -opening : opening
  const card = cardFields(values)
  return {
    name: values.name.trim(),
    type: values.type,
    currency: values.currency,
    institution: values.institution.trim() || null,
    color: values.color,
    include_in_net_worth: values.includeInNetWorth,
    ...(values.type === 'credit_card' ? card : {}),
    opening_balance: signed === null ? null : toDecimalString(signed, values.currency),
  }
}

export function toUpdateAccountBody(values: AccountFormValues): UpdateAccountBody {
  return {
    name: values.name.trim(),
    type: values.type,
    currency: values.currency,
    institution: values.institution.trim() || null,
    color: values.color,
    include_in_net_worth: values.includeInNetWorth,
    ...cardFields(values),
  }
}
