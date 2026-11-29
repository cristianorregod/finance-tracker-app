import type { Account, CategoryGroup, CategoryKind } from '@/shared/api/types'
import { normalizeText } from '@/shared/lib/text'
import { type CategoryInfo, findCategoryByName, selectableCategories } from '@/features/categories/model/categories'

/**
 * Keywords → default category name (ported from the prototype's KW table). Matched against
 * the whole normalized text; the first hit wins.
 */
export const KW: [RegExp, string][] = [
  [/almuerzo|cena|restaurante|cafe|brunch/, 'Restaurantes'],
  [/mercado|super|fruver/, 'Mercado'],
  [/domicilio|rappi/, 'Domicilios'],
  [/gasolina|tanqueo|combustible/, 'Combustible'],
  [/taxi|uber|bus\b|metro/, 'Taxi y transporte público'],
  [/parqueadero|peaje/, 'Parqueaderos y peajes'],
  [/gym|gimnasio/, 'Gimnasio'],
  [/streaming|suscripcion|netflix|spotify/, 'Suscripciones'],
  [/regalo/, 'Regalos y donaciones'],
  [/drogueria|medicamento|farmacia/, 'Medicamentos'],
  [/cine|concierto|salida/, 'Salidas'],
  [/ropa|zapato|camisa/, 'Ropa'],
  [/salario|sueldo/, 'Salario'],
]

type AccountMatcher = (account: Account, name: string) => boolean

/**
 * Account aliases (ported from the prototype's AL table). The prototype pointed to fixed
 * accounts; here each alias describes how to recognize the account among the user's own.
 */
export const AL: [RegExp, AccountMatcher][] = [
  [/^visa$/, (_, name) => name.includes('visa')],
  [/^(master|mastercard|mc)$/, (_, name) => name.includes('master')],
  [/^(efectivo|cash)$/, (account, name) => account.type === 'cash' || name.includes('efectivo')],
  [/^nomina$/, (_, name) => name.includes('nomina')],
  [/^ahorros?$/, (account, name) => account.type === 'savings' || name.includes('ahorro')],
]

/** Words too generic to identify an account by themselves. */
const GENERIC_WORDS = new Set(['cuenta', 'tarjeta', 'de', 'del', 'la', 'el', 'banco', 'credito', 'debito', 'usd', 'cop'])

const AMOUNT_PATTERN = /(\d[\d.,]*)\s*(k|mil|millones|m)?(?![a-z])/
const AMOUNT_TOKEN = /^\d[\d.,]*(k|mil|m|millones)?$/
const SUFFIX_TOKENS = new Set(['k', 'mil', 'm', 'millones'])

function onlyMatch(accounts: Account[], test: (account: Account, name: string) => boolean): Account | undefined {
  const found = accounts.filter((account) => test(account, normalizeText(account.name)))
  return found.length === 1 ? found[0] : undefined
}

/** The account a single word refers to, if it unambiguously names one. */
export function accountForWord(word: string, accounts: Account[]): Account | undefined {
  const token = normalizeText(word)
  if (!token) return undefined
  for (const [pattern, matcher] of AL) {
    if (pattern.test(token)) {
      const account = onlyMatch(accounts, matcher)
      if (account) return account
    }
  }
  if (token.length < 3 || GENERIC_WORDS.has(token)) return undefined
  return (
    onlyMatch(accounts, (_, name) => name === token) ??
    onlyMatch(accounts, (_, name) => name.split(/\s+/).includes(token))
  )
}

function categoryForText(normalized: string, groups: CategoryGroup[]): CategoryInfo | undefined {
  for (const [pattern, name] of KW) {
    if (pattern.test(normalized)) {
      const category = findCategoryByName(groups, name)
      if (category) return category
    }
  }
  // Fall back to the user's own category names written in the text ("45k hobbies").
  const all = (['expense', 'income'] as CategoryKind[])
    .flatMap((kind) => selectableCategories(groups, kind))
    .flatMap((group) => group.options)
    .sort((a, b) => b.name.length - a.name.length)
  return all.find((category) => {
    const name = normalizeText(category.name)
    return new RegExp(`(^|\\s)${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`).test(normalized)
  })
}

export interface QuickTextResult {
  /** The amount as typed, normalized for parseAmount ("45k", "1.250.000"). */
  amount?: string
  accountId?: number
  category?: CategoryInfo
  description?: string
}

/**
 * Read a one-line entry such as "45k almuerzo visa": the amount, the account (by alias or
 * name) and the category (by keyword), and keep the remaining words as the description.
 */
export function parseQuickText(text: string, accounts: Account[], groups: CategoryGroup[]): QuickTextResult {
  const normalized = normalizeText(text)
  const result: QuickTextResult = {}

  const amount = AMOUNT_PATTERN.exec(normalized)
  if (amount?.[1]) {
    const suffix = amount[2]
    result.amount = amount[1] + (suffix ? (suffix === 'mil' ? 'k' : suffix === 'millones' ? 'm' : suffix) : '')
  }

  const rest = text
    .trim()
    .split(/\s+/)
    .filter((word) => {
      const token = normalizeText(word)
      const account = result.accountId === undefined ? accountForWord(word, accounts) : undefined
      if (account) {
        result.accountId = account.id
        return false
      }
      return !AMOUNT_TOKEN.test(token) && !SUFFIX_TOKENS.has(token)
    })

  result.category = categoryForText(normalized, groups)
  const description = rest.join(' ')
  if (description) result.description = description.charAt(0).toUpperCase() + description.slice(1)
  return result
}
