import { type FormEvent, useState } from 'react'
import { Button } from '@/shared/ui/atoms/Button'
import { Input } from '@/shared/ui/atoms/Input'
import { Brand } from '@/shared/ui/atoms/Logo'
import { Field } from '@/shared/ui/molecules/Field'
import { type LoginErrors, validateCredentials } from '../model/credentials'
import styles from './LoginForm.module.css'

interface LoginFormProps {
  onSubmit: (email: string, password: string) => void
  pending: boolean
  error: string | null
}

export function LoginForm({ onSubmit, pending, error }: LoginFormProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<LoginErrors>({})

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = validateCredentials(email, password)
    setErrors(found)
    if (!found.email && !found.password) onSubmit(email.trim(), password)
  }

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <Brand className={styles.brand} />
        <h1>Inicia sesión</h1>
        <p className={styles.sub}>Tus movimientos, cuentas y patrimonio en un solo lugar.</p>
        <form className={styles.form} onSubmit={submit} noValidate>
          <Field label="Correo">
            <Input
              type="email"
              name="email"
              autoComplete="username"
              inputMode="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={errors.email ? true : undefined}
            />
            {errors.email ? <span className={styles.fieldError}>{errors.email}</span> : null}
          </Field>
          <Field label="Contraseña">
            <Input
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={errors.password ? true : undefined}
            />
            {errors.password ? <span className={styles.fieldError}>{errors.password}</span> : null}
          </Field>
          <p className={styles.error} role="alert">
            {error}
          </p>
          <Button type="submit" variant="primary" size="big" disabled={pending}>
            {pending ? 'Entrando…' : 'Entrar'}
          </Button>
        </form>
      </div>
    </main>
  )
}
