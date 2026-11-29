import type { TransactionKind } from '@/shared/api/types'
import { isISODate } from '@/shared/lib/dates'

export interface TransactionFilters {
  q: string
  accountId: number | null
  categoryId: number | null
  kind: TransactionKind | null
  from: string | null
  to: string | null
}

export const EMPTY_FILTERS: TransactionFilters = {
  q: '',
  accountId: null,
  categoryId: null,
  kind: null,
  from: null,
  to: null,
}

/** Kinds as they appear in URLs (Spanish, readable) and as the API names them. */
const KIND_SLUGS: Record<string, TransactionKind> = {
  gasto: 'expense',
  ingreso: 'income',
  transferencia: 'transfer',
  devolucion: 'refund',
  ajuste: 'adjustment',
}
const SLUG_OF_KIND = Object.fromEntries(Object.entries(KIND_SLUGS).map(([slug, kind]) => [kind, slug])) as Record<
  TransactionKind,
  string
>

export const KIND_FILTERS: { kind: TransactionKind | null; label: string }[] = [
  { kind: null, label: 'Todos' },
  { kind: 'expense', label: 'Gastos' },
  { kind: 'income', label: 'Ingresos' },
  { kind: 'transfer', label: 'Transferencias' },
  { kind: 'refund', label: 'Devoluciones' },
  { kind: 'adjustment', label: 'Ajustes' },
]

const positiveInt = (value: string | null): number | null => {
  const n = Number(value)
  return value && Number.isInteger(n) && n > 0 ? n : null
}

export function filtersFromParams(params: URLSearchParams): TransactionFilters {
  const from = params.get('desde')
  const to = params.get('hasta')
  return {
    q: params.get('q') ?? '',
    accountId: positiveInt(params.get('cuenta')),
    categoryId: positiveInt(params.get('categoria')),
    kind: KIND_SLUGS[params.get('tipo') ?? ''] ?? null,
    from: from && isISODate(from) ? from : null,
    to: to && isISODate(to) ? to : null,
  }
}

export function filtersToParams(filters: TransactionFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.q.trim()) params.set('q', filters.q)
  if (filters.accountId) params.set('cuenta', String(filters.accountId))
  if (filters.categoryId) params.set('categoria', String(filters.categoryId))
  if (filters.kind) params.set('tipo', SLUG_OF_KIND[filters.kind])
  if (filters.from) params.set('desde', filters.from)
  if (filters.to) params.set('hasta', filters.to)
  return params
}

export function hasFilters(filters: TransactionFilters): boolean {
  return filtersToParams(filters).toString() !== ''
}

/** Query parameters for GET /v1/transactions. */
export function toApiQuery(filters: TransactionFilters) {
  const range = filters.from && filters.to && filters.from > filters.to ? { from: filters.to, to: filters.from } : filters
  return {
    q: filters.q.trim() || undefined,
    account_id: filters.accountId ?? undefined,
    category_id: filters.categoryId ?? undefined,
    kind: filters.kind ?? undefined,
    from: range.from ?? undefined,
    to: range.to ?? undefined,
  }
}
