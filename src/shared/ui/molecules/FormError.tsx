import type { ReactNode } from 'react'
import styles from './FormError.module.css'

/** The form-level error line; always rendered so the layout does not jump. */
export function FormError({ children }: { children?: ReactNode }) {
  return (
    <p className={styles.error} role="alert">
      {children}
    </p>
  )
}

export function FieldError({ children }: { children?: ReactNode }) {
  return children ? <span className={styles.fieldError}>{children}</span> : null
}
