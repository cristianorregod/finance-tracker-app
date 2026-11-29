import { Link } from 'react-router'
import { Icon, type IconName } from '@/shared/ui/atoms/Icon'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { Panel } from '@/shared/ui/molecules/Panel'
import styles from './Settings.module.css'

export interface MoreItem {
  to: string
  label: string
  description: string
  icon: IconName
}

/** "Más": the sections that do not fit in the bottom tabs (the app wires the list). */
export function MorePage({ items }: { items: MoreItem[] }) {
  return (
    <>
      <PageHeader title="Más" />
      <Panel className={styles.menu}>
        <nav aria-label="Más secciones">
          {items.map((item) => (
            <Link key={item.to} to={item.to}>
              <span className={styles.icon}>
                <Icon name={item.icon} />
              </span>
              <span className={styles.text}>
                <strong>{item.label}</strong>
                <span>{item.description}</span>
              </span>
              <Icon name="chev" size={18} />
            </Link>
          ))}
        </nav>
      </Panel>
    </>
  )
}
