export interface LoginErrors {
  email?: string
  password?: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Client-side checks before calling the API; the API remains the source of truth. */
export function validateCredentials(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {}
  if (!email.trim()) errors.email = 'Escribe tu correo.'
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Ese correo no parece válido.'
  if (!password) errors.password = 'Escribe tu contraseña.'
  return errors
}
