import type { ApiKey, ApiKeyScope, CreateApiKeyBody } from '@/shared/api/types'
import { formatDayWithYear, TIME_ZONE, todayISO } from '@/shared/lib/dates'

export const MAX_KEY_NAME = 60
export const DEFAULT_KEY_NAME = 'Atajos de iPhone'

export interface ScopeOption {
  value: ApiKeyScope
  label: string
  hint: string
}

/** What each scope lets a key do, in the order the form shows them. */
export const SCOPE_OPTIONS: ScopeOption[] = [
  { value: 'transactions:write', label: 'Registrar movimientos', hint: 'Atajos de iPhone y Apple Pay' },
  { value: 'transactions:read', label: 'Ver movimientos', hint: 'Buscar y listar movimientos' },
  { value: 'accounts:read', label: 'Ver cuentas', hint: 'Cuentas y saldos' },
  { value: 'reports:read', label: 'Ver reportes', hint: 'Patrimonio, flujo de caja y gastos' },
]

export function scopeLabel(scope: ApiKeyScope): string {
  return SCOPE_OPTIONS.find((option) => option.value === scope)?.label ?? scope
}

export type ExpiryChoice = 'never' | '30' | '90' | '365'

export const EXPIRY_OPTIONS: { value: ExpiryChoice; label: string }[] = [
  { value: 'never', label: 'Sin vencimiento' },
  { value: '30', label: '30 días' },
  { value: '90', label: '90 días' },
  { value: '365', label: '1 año' },
]

const DAY_MS = 24 * 60 * 60 * 1000

/** The `expires_at` timestamp (UTC, ISO 8601) for an expiry choice, or null. */
export function expiresAtFor(choice: ExpiryChoice, now: Date = new Date()): string | null {
  if (choice === 'never') return null
  return new Date(now.getTime() + Number(choice) * DAY_MS).toISOString()
}

export interface KeyFormValues {
  name: string
  scopes: ApiKeyScope[]
  expiry: ExpiryChoice
}

export type KeyFormErrors = Partial<Record<'name' | 'scopes', string>>

export function emptyKeyForm(): KeyFormValues {
  return { name: DEFAULT_KEY_NAME, scopes: ['transactions:write'], expiry: 'never' }
}

export function validateKeyForm(values: KeyFormValues): KeyFormErrors {
  const errors: KeyFormErrors = {}
  const name = values.name.trim()
  if (!name) errors.name = 'Escribe un nombre.'
  else if (name.length > MAX_KEY_NAME) errors.name = `Máximo ${MAX_KEY_NAME} caracteres.`
  if (values.scopes.length === 0) errors.scopes = 'Elige al menos un permiso.'
  return errors
}

export function toCreateKeyBody(values: KeyFormValues, now: Date = new Date()): CreateApiKeyBody {
  const scopes = SCOPE_OPTIONS.map((option) => option.value).filter((scope) => values.scopes.includes(scope))
  return { name: values.name.trim(), scopes, expires_at: expiresAtFor(values.expiry, now) }
}

/** "28 nov 2026": the calendar day of a timestamp in Bogota. */
function dayOf(timestamp: string): string {
  return formatDayWithYear(todayISO(TIME_ZONE, new Date(timestamp)))
}

export function lastUsedLabel(key: Pick<ApiKey, 'last_used_at'>): string {
  return key.last_used_at ? `último uso ${dayOf(key.last_used_at)}` : 'sin uso'
}

export function isExpired(key: Pick<ApiKey, 'expires_at'>, now: Date = new Date()): boolean {
  return key.expires_at !== null && new Date(key.expires_at).getTime() <= now.getTime()
}

/** Lowercase: it follows the last use in the list ("último uso … · vence …"). */
export function expiryLabel(key: Pick<ApiKey, 'expires_at'>, now: Date = new Date()): string {
  if (key.expires_at === null) return 'sin vencimiento'
  return isExpired(key, now) ? 'vencida' : `vence ${dayOf(key.expires_at)}`
}
