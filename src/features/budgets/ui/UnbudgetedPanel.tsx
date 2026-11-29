import { Link } from 'react-router'
import type { UnbudgetedCategory } from '@/shared/api/types'
import { BASE_CURRENCY, formatMoney, toMinor } from '@/shared/lib/money'
import { Button } from '@/shared/ui/atoms/Button'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { suggestionLabel } from '../model/budget'
import styles from './Budgets.module.css'

interface UnbudgetedPanelProps {
  total: string
  categories: UnbudgetedCategory[]
  groupNameOf: (item: UnbudgetedCategory) => string | null
  onCreate?: (item: UnbudgetedCategory) => void
  busyId: number | null
}

/** Spending without a line: it still counts, and one tap turns it into a line. */
export function UnbudgetedPanel({ total, categories, groupNameOf, onCreate, busyId }: UnbudgetedPanelProps) {
  return (
    <aside>
      <Panel
        title="Sin presupuestar"
        aside={<span className={styles.figure}>{formatMoney(toMinor(total, BASE_CURRENCY))}</span>}
      >
        {categories.length === 0 ? (
          <EmptyState>Todo tu gasto tiene presupuesto.</EmptyState>
        ) : (
          categories.map((item) => {
            const group = groupNameOf(item)
            return (
              <div key={item.category_id} className={styles.unbudgeted}>
                <div className={styles.lineHead}>
                  <span>
                    {item.name}
                    {group ? <span className="muted small"> · {group}</span> : null}
                  </span>
                  <b>{formatMoney(toMinor(item.spent, BASE_CURRENCY))}</b>
                </div>
                {onCreate ? (
                  <Button
                    size="sm"
                    onClick={() => onCreate(item)}
                    disabled={busyId === item.category_id}
                    aria-label={`${suggestionLabel(item)} para ${item.name}`}
                  >
                    {suggestionLabel(item)}
                  </Button>
                ) : null}
              </div>
            )
          })
        )}
        <p className={styles.note}>
          Todo gasto cuenta: lo que no tiene línea aparece aquí y suma al total del periodo. Pasarte nunca bloquea un
          registro, solo se marca en rojo. La marca negra es el ritmo planeado para hoy.
        </p>
        <p className={styles.note}>
          El día de inicio del periodo y los días de gastos fijos se cambian en <Link to="/ajustes">Ajustes</Link>.
        </p>
      </Panel>
    </aside>
  )
}
