import type { CSSProperties } from 'react'
import { formatShort } from '@/shared/lib/money'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import type { LineGroup } from '../model/budget'
import { BudgetLineRow } from './BudgetLineRow'
import styles from './Budgets.module.css'

interface GroupHeadProps {
  name: string
  color: string
  figure?: string
}

function GroupHead({ name, color, figure }: GroupHeadProps) {
  return (
    <div className={styles.groupHead} style={{ '--c': color } as CSSProperties}>
      <i aria-hidden="true" />
      <h2>{name}</h2>
      {figure ? <span className="muted small">{figure}</span> : null}
    </div>
  )
}

interface ViewProps {
  groups: LineGroup[]
  onOpenLine?: (categoryId: number) => void
}

/** The period's lines by group, each group on its metro line. */
export function BudgetLinesView({ groups, onOpenLine }: ViewProps) {
  if (groups.length === 0) {
    return (
      <Panel>
        <EmptyState>
          Este periodo aún no tiene líneas de presupuesto.
        </EmptyState>
      </Panel>
    )
  }
  return (
    <Panel>
      <div className={styles.groups}>
        {groups.map((group) => (
          <section key={group.id} className={styles.group} aria-label={group.name}>
            <GroupHead
              name={group.name}
              color={group.color}
              figure={`${formatShort(group.spent)} de ${formatShort(group.limit)}`}
            />
            {group.lines.map((line) => (
              <BudgetLineRow
                key={line.category_id}
                line={line}
                label={line.is_group ? 'Todo el grupo' : line.name}
                color={group.color}
                onOpen={onOpenLine ? () => onOpenLine(line.category_id) : undefined}
              />
            ))}
          </section>
        ))}
      </div>
    </Panel>
  )
}
