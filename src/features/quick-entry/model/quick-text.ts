import type { Account, CategoryGroup, CategoryKind } from '@/shared/api/types'
import { normalizeText } from '@/shared/lib/text'
import { type CategoryInfo, findCategoryByName, selectableCategories } from '@/features/categories/model/categories'

/*
 * Local copy of the API's quick-entry parser (finance-tracker-api, app/quick_entries/parser.py),
 * so the capture sheet fills in instantly and offline. The API is the source of truth: change
 * the tables and rules in both places.
 */

/** Keywords → default category name. Matched against the folded text; the first hit wins. */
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
  [/salario|sueldo|nomina/, 'Salario'],
]

type AccountMatcher = (account: Account, name: string) => boolean

/** Built-in aliases: how to recognize an account among the user's own. */
export const AL: [RegExp, AccountMatcher][] = [
  [/^visa$/, (_, name) => name.includes('visa')],
  [/^(master|mastercard|mc)$/, (_, name) => name.includes('master')],
  [/^(efectivo|cash)$/, (account, name) => account.type === 'cash' || name.includes('efectivo')],
  [/^nomina$/, (_, name) => name.includes('nomina')],
  [/^ahorros?$/, (account, name) => account.type === 'savings' || name.includes('ahorro')],
]

/** Words too generic to identify an account by themselves. */
const GENERIC_WORDS = new Set(['cuenta', 'tarjeta', 'de', 'del', 'la', 'el', 'banco', 'credito', 'debito', 'usd', 'cop'])
const MIN_NAME_WORD = 3

/** Connectors and filler words dropped at the edges of the description ("almuerzo con la"). */
const EDGE_WORDS = new Set([
  'a',
  'al',
  'con',
  'de',
  'del',
  'el',
  'en',
  'la',
  'las',
  'lo',
  'los',
  'mi',
  'para',
  'por',
  'y',
  'peso',
  'pesos',
  'dolar',
  'dolares',
  'usd',
  'cop',
  'tarjeta',
  'cuenta',
])

const AMOUNT_PATTERN = /(\d[\d.,]*)\s*(k|mil|millones|millon|m)?(?![a-z])/
const AMOUNT_WORD = /^(us)?\$?\d[\d.,]*(k|mil|m|millon|millones)?$/
const SUFFIX_WORDS = new Set(['k', 'mil', 'm', 'millon', 'millones'])
const SUFFIX_ALIASES: Record<string, string> = { mil: 'k', millon: 'm', millones: 'm' }
const TRAILING_PUNCTUATION = /[.,;:!?¡¿]+$/

/** Folded words without punctuation: "Débito-1234." → ["debito", "1234"]. */
function words(text: string): string[] {
  return normalizeText(text)
    .replace(/[^0-9a-z]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
}

const tokenKey = (token: string) => words(token).join(' ')

function onlyMatch(accounts: Account[], test: AccountMatcher): Account | undefined {
  const found = accounts.filter((account) => test(account, normalizeText(account.name)))
  return found.length === 1 ? found[0] : undefined
}

function findPhrase(haystack: string[], phrase: string[]): number[] | undefined {
  if (phrase.length === 0) return undefined
  for (let start = 0; start + phrase.length <= haystack.length; start += 1) {
    if (phrase.every((word, offset) => haystack[start + offset] === word)) {
      return phrase.map((_, offset) => start + offset)
    }
  }
  return undefined
}

function usableName(account: Account): string[] {
  const name = words(account.name)
  const [only] = name
  if (name.length === 1 && only !== undefined && (only.length < MIN_NAME_WORD || GENERIC_WORDS.has(only))) return []
  return name
}

export interface FoundAccount {
  account: Account
  /** Indices of the words that named the account (left out of the description). */
  tokens: Set<number>
}

/** The account with the longest phrase in the words, if exactly one has it. */
function longestPhrase(
  tokens: string[],
  accounts: Account[],
  phrasesOf: (account: Account) => string[][],
): FoundAccount | undefined {
  const flat = tokens.flatMap((token, index) => words(token).map((word) => ({ word, index })))
  const haystack = flat.map((item) => item.word)
  const best = new Map<number, number[]>()
  for (const account of accounts) {
    for (const phrase of phrasesOf(account)) {
      const span = findPhrase(haystack, phrase)
      if (span && span.length > (best.get(account.id)?.length ?? 0)) best.set(account.id, span)
    }
  }
  const longest = Math.max(0, ...[...best.values()].map((span) => span.length))
  const winners = [...best.entries()].filter(([, span]) => span.length === longest)
  const [winner] = winners
  if (winners.length !== 1 || !winner) return undefined
  const account = accounts.find((candidate) => candidate.id === winner[0])
  if (!account) return undefined
  return { account, tokens: new Set(winner[1].map((position) => flat[position]?.index ?? -1)) }
}

/**
 * The account the words name, in order: a user alias, the whole account name, a built-in
 * alias, then one word of the account name. Ambiguous matches are ignored.
 */
export function findAccount(tokens: string[], accounts: Account[]): FoundAccount | undefined {
  const byAlias = longestPhrase(tokens, accounts, (account) => account.aliases.map((alias) => alias.split(' ')))
  if (byAlias) return byAlias
  const byName = longestPhrase(tokens, accounts, (account) => [usableName(account)])
  if (byName) return byName
  const keys = tokens.map(tokenKey)
  for (const [index, key] of keys.entries()) {
    for (const [pattern, matcher] of AL) {
      const account = pattern.test(key) ? onlyMatch(accounts, matcher) : undefined
      if (account) return { account, tokens: new Set([index]) }
    }
  }
  for (const [index, key] of keys.entries()) {
    if (key.length < MIN_NAME_WORD || GENERIC_WORDS.has(key) || key.includes(' ')) continue
    const account = onlyMatch(accounts, (_, name) => name.split(/\s+/).includes(key))
    if (account) return { account, tokens: new Set([index]) }
  }
  return undefined
}

/** The account a single word refers to, if it unambiguously names one. */
export function accountForWord(word: string, accounts: Account[]): Account | undefined {
  return findAccount([word], accounts)?.account
}

function isAmountWord(token: string): boolean {
  const key = normalizeText(token).replace(TRAILING_PUNCTUATION, '')
  return AMOUNT_WORD.test(key) || SUFFIX_WORDS.has(key)
}

function categoryForText(text: string, groups: CategoryGroup[]): CategoryInfo | undefined {
  const normalized = normalizeText(text)
  for (const [pattern, name] of KW) {
    if (pattern.test(normalized)) {
      const category = findCategoryByName(groups, name)
      if (category) return category
    }
  }
  // Fall back to the user's own category names written in the text ("45k hobbies").
  const textWords = words(text)
  return (['expense', 'income'] as CategoryKind[])
    .flatMap((kind) => selectableCategories(groups, kind))
    .flatMap((group) => group.options)
    .sort((a, b) => b.name.length - a.name.length)
    .find((category) => findPhrase(textWords, words(category.name)))
}

function descriptionFrom(tokens: string[]): string {
  const kept = tokens.filter((token) => words(token).length > 0)
  while (kept.length && EDGE_WORDS.has(tokenKey(kept[0] ?? ''))) kept.shift()
  while (kept.length && EDGE_WORDS.has(tokenKey(kept[kept.length - 1] ?? ''))) kept.pop()
  const text = kept.join(' ').replace(TRAILING_PUNCTUATION, '').trim()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export interface QuickTextResult {
  /** The amount as typed, normalized for parseAmount ("45k", "1.250.000"). */
  amount?: string
  accountId?: number
  category?: CategoryInfo
  description?: string
}

/**
 * Read a one-line entry such as "45k almuerzo visa": the account (by alias or name), then the
 * amount and the category (by keyword or name) in the remaining words, which also become the
 * description.
 */
export function parseQuickText(text: string, accounts: Account[], groups: CategoryGroup[]): QuickTextResult {
  const result: QuickTextResult = {}
  const tokens = text.trim().split(/\s+/).filter(Boolean)
  const found = findAccount(tokens, accounts)
  if (found) result.accountId = found.account.id
  let rest = tokens.filter((_, index) => !found?.tokens.has(index))

  const amount = AMOUNT_PATTERN.exec(normalizeText(rest.join(' ')))
  if (amount?.[1]) {
    const suffix = amount[2] ?? ''
    result.amount = amount[1].replace(/[.,]+$/, '') + (SUFFIX_ALIASES[suffix] ?? suffix)
  }
  rest = rest.filter((token) => !isAmountWord(token))

  result.category = categoryForText(rest.join(' '), groups)
  const description = descriptionFrom(rest)
  if (description) result.description = description
  return result
}
