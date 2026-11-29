import { API_URL } from '@/shared/api/config'

/** Values the iPhone Shortcuts need, as the guide shows them (each one copyable). */
export interface ShortcutValues {
  url: string
  method: string
  authHeader: string
  authValue: string
  idempotencyHeader: string
}

export function shortcutValues(apiUrl: string = API_URL): ShortcutValues {
  return {
    url: `${apiUrl.replace(/\/+$/, '')}/v1/quick-entries`,
    method: 'POST',
    authHeader: 'Authorization',
    authValue: 'Bearer ',
    idempotencyHeader: 'Idempotency-Key',
  }
}

/** JSON fields of the request body and of the response, as the Shortcuts actions name them. */
export const TEXT_FIELD = 'text'
export const WALLET_FIELDS = [
  { field: 'amount', input: 'Importe (Amount)' },
  { field: 'merchant', input: 'Comerciante (Merchant)' },
  { field: 'card', input: 'Tarjeta o pase (Card or Pass)' },
] as const
export const CONFIRMATION_FIELD = 'confirmation'
export const ERROR_FIELD = 'error.message'
