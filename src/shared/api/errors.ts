/** A failed API call: the HTTP status and the API's error envelope, when there is one. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }

  static from(response: Response, body: unknown): ApiError {
    const envelope = (body as { error?: { code?: unknown; message?: unknown } } | undefined)?.error
    const code = typeof envelope?.code === 'string' ? envelope.code : 'http_error'
    const message =
      typeof envelope?.message === 'string' ? envelope.message : `HTTP ${response.status}`
    return new ApiError(response.status, code, message)
  }
}

interface FetchResult<T> {
  data?: T
  error?: unknown
  response: Response
}

/** Await an openapi-fetch call and return its data, throwing ApiError on failure. */
export async function unwrap<T>(call: Promise<FetchResult<T>>): Promise<T> {
  const result = await call
  if (!result.response.ok) throw ApiError.from(result.response, result.error)
  return result.data as T
}

/** API messages (in English) mapped to Spanish copy for the UI. */
const MESSAGE_TRANSLATIONS: [RegExp, string][] = [
  [/invalid (email|credentials)|incorrect email or password/i, 'Correo o contraseña incorrectos.'],
  [/account with this name already exists/i, 'Ya existe una cuenta con ese nombre.'],
  [/alias .* is already used by account/i, 'Uno de esos alias ya lo usa otra cuenta.'],
  [/already exists/i, 'Ya existe uno con ese nombre.'],
  [/is archived and accepts no new movements/i, 'Está archivada y no acepta movimientos nuevos.'],
  [/currency of an account with movements/i, 'No se puede cambiar la moneda de una cuenta con movimientos.'],
  [/unarchive the group/i, 'Primero desarchiva el grupo de esta categoría.'],
  [/target group already has categories named/i, 'El grupo destino ya tiene categorías con esos nombres.'],
  [/only categories of the same kind/i, 'Solo se pueden combinar categorías del mismo tipo.'],
  [/can only be merged into another group/i, 'Un grupo con categorías solo se puede combinar con otro grupo.'],
  [/cannot merge into an archived category/i, 'No se puede combinar con una categoría archivada.'],
  [/merged into one of its own categories/i, 'Un grupo no se puede combinar con una de sus categorías.'],
  [/group with categories cannot be nested/i, 'Un grupo con categorías no puede quedar dentro de otro.'],
  [/two different accounts/i, 'Elige dos cuentas distintas.'],
  [/at most \d+ active API keys/i, 'Ya tienes el máximo de API keys activas. Revoca una primero.'],
  // Budgets
  [/either a group line or lines for its categories/i, 'Un grupo lleva una línea para todo el grupo o líneas por categoría, nunca ambas.'],
  [/only one line per period/i, 'Cada categoría puede tener una sola línea por periodo.'],
  [/is not the start of a budget period/i, 'Esa fecha no es el inicio de un periodo de presupuesto.'],
  [/budget lines need an expense category/i, 'Los presupuestos solo aplican a categorías de gasto.'],
  [/budget period was just saved/i, 'El periodo se acaba de guardar. Inténtalo de nuevo.'],
  [/start_day must be between/i, 'El día de inicio va del 1 al 28.'],
  [/fixed_ramp_days must be between/i, 'Los días de gastos fijos van del 1 al 15.'],
  // Funds
  [/link either a group or its categories/i, 'Un fondo cubre un grupo entero o algunas de sus categorías, no ambos.'],
  [/already covered by another fund/i, 'Esa categoría ya la cubre otro fondo.'],
  [/only funds in the base currency/i, 'Solo un fondo en pesos puede cubrir categorías.'],
  [/funds can only cover expense categories/i, 'Un fondo solo cubre categorías de gasto.'],
  [/only fund accounts can cover categories/i, 'Solo una cuenta de tipo fondo puede cubrir categorías.'],
  [/both categories are covered by funds/i, 'Las dos categorías están cubiertas por fondos: desvincula una antes de combinarlas.'],
  [/two funds would cover the same categories/i, 'Dos fondos quedarían cubriendo las mismas categorías: desvincula uno primero.'],
  // Goals
  [/already has an active goal/i, 'Esa cuenta ya tiene una meta activa.'],
  [/goal needs an asset account/i, 'La meta necesita una cuenta de ahorro, no una tarjeta.'],
  // Loans
  [/another active loan already uses this category/i, 'Otro crédito activo ya usa esa categoría.'],
  [/loan needs an expense category inside a group/i, 'Elige una subcategoría de gasto, por ejemplo Créditos › Vehículo.'],
  [/installments_total must be between/i, 'El número de cuotas va de 1 a 600.'],
  [/set the account that pays the loan first/i, 'Elige la cuenta que paga el crédito para agregarlo a próximos pagos.'],
  [/account that pays the loan must be in the base currency/i, 'La cuenta que paga el crédito debe estar en pesos.'],
  [/every installment of this loan is already due/i, 'Todas las cuotas de este crédito ya vencieron.'],
  // Recurrences
  [/occurrence is already (confirmed|skipped)/i, 'Ese pago ya se registró u omitió.'],
  [/already belongs to another occurrence/i, 'Ese movimiento ya está vinculado a otro pago.'],
  [/recurrence cannot be linked to a/i, 'Ese movimiento es de otro tipo.'],
  [/recurrence has no occurrence on that date/i, 'Ese pago no corresponde a esa fecha.'],
  [/ends_on must be on or after anchor_on/i, 'La fecha de fin debe ser igual o posterior a la primera fecha.'],
  [/days of the month must be between/i, 'Los días del mes van del 1 al 31.'],
  [/templates need \d+ different day/i, 'Escribe días del mes distintos.'],
  [/to_account_id is required for transfers/i, 'Elige la cuenta que recibe.'],
  [/category_id is required for/i, 'Elige una categoría.'],
  [/templates need an? \w+ category/i, 'Elige una categoría del tipo del pago.'],
  [/loan installment is an expense/i, 'La cuota de un crédito es un gasto.'],
  [/loan already has a recurrence/i, 'Ese crédito ya está en próximos pagos.'],
  // Planning, shared
  [/category .* is archived/i, 'Esa categoría está archivada.'],
  [/account .* is archived/i, 'Esa cuenta está archivada.'],
  [/amount must be greater than zero/i, 'El monto debe ser mayor que cero.'],
]

const CODE_MESSAGES: Record<string, string> = {
  exchange_rate_missing:
    'Falta la tasa de cambio para esa fecha. Un administrador debe registrarla primero.',
}

/** A short, user-facing Spanish message for any error thrown by an API call. */
export function describeError(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'No hay conexión con el servidor. Revisa tu red e inténtalo de nuevo.'
  }
  const byCode = CODE_MESSAGES[error.code]
  if (byCode) return byCode
  const translated = MESSAGE_TRANSLATIONS.find(([pattern]) => pattern.test(error.message))
  if (translated) return translated[1]
  if (error.status === 401) return 'Tu sesión terminó. Vuelve a iniciar sesión.'
  if (error.status === 404) return 'No encontramos ese registro. Puede que ya no exista.'
  if (error.status === 409) return 'No se pudo completar por un conflicto con los datos actuales.'
  if (error.status === 422) return 'Revisa los datos e inténtalo de nuevo.'
  if (error.status === 429) return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.'
  return 'El servidor tuvo un problema. Inténtalo de nuevo en un momento.'
}
