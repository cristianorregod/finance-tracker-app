import { cx } from '@/shared/lib/cx'
import styles from './Logo.module.css'

export function LogoMark() {
  return <span className={styles.logo} aria-hidden="true" />
}

/** Logo and app name. */
export function Brand({ className }: { className?: string }) {
  return (
    <span className={cx(styles.brand, className)}>
      <LogoMark />
      Finanzas
    </span>
  )
}
