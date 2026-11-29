import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from '@/shared/lib/cx'
import { Icon } from '../atoms/Icon'
import styles from './PageHeader.module.css'

interface PageHeaderProps {
  title: ReactNode
  sub?: ReactNode
  back?: { to: string; label: string; mobileOnly?: boolean }
  actions?: ReactNode
}

export function PageHeader({ title, sub, back, actions }: PageHeaderProps) {
  return (
    <header className={styles.header}>
      <div>
        {back ? (
          <Link className={cx(styles.back, back.mobileOnly && 'm-only')} to={back.to}>
            <Icon name="back" size={18} />
            {back.label}
          </Link>
        ) : null}
        <h1>{title}</h1>
        {sub ? <p className={styles.sub}>{sub}</p> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  )
}
