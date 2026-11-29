import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { cx } from '@/shared/lib/cx'
import styles from './Button.module.css'

type Variant = 'default' | 'primary' | 'danger'
type Size = 'md' | 'sm' | 'big'

interface StyleProps {
  variant?: Variant
  size?: Size
}

function buttonClass({ variant = 'default', size = 'md' }: StyleProps, className?: string) {
  return cx(
    styles.btn,
    variant === 'primary' && styles.primary,
    variant === 'danger' && styles.danger,
    size === 'sm' && styles.sm,
    size === 'big' && styles.big,
    className,
  )
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & StyleProps

export function Button({ variant, size, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, size }, className)} {...props} />
}

export function ButtonLink({ variant, size, className, ...props }: LinkProps & StyleProps) {
  return <Link className={buttonClass({ variant, size }, className)} {...props} />
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  children: ReactNode
}

/** Square 44px button with an icon and an accessible label. */
export function IconButton({ label, className, type = 'button', ...props }: IconButtonProps) {
  return <button type={type} aria-label={label} className={cx(styles.icon, className)} {...props} />
}

/** Text-only button styled as a link ("+ Agregar línea", "Ver todos"). */
export function LinkButton({ className, type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={cx(styles.link, className)} {...props} />
}
