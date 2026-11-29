import type { CSSProperties, ReactNode } from 'react'
import type { BudgetStatus } from '@/shared/api/types'
import { formatMoney, formatShort } from '@/shared/lib/money'
import { FormError } from '@/shared/ui/molecules/FormError'
import { Panel } from '@/shared/ui/molecules/Panel'
import { Legend, StackBar } from '@/shared/ui/molecules/StackBar'
import { barScale, type HalfView, plannedRatio, type SpendSegment, spentPercent } from '../model/budget'
import styles from './Budgets.module.css'

interface BudgetSummaryProps {
  status: BudgetStatus
  segments: SpendSegment[]
  /** Buttons on the right of the title. */
  actions?: ReactNode
  error?: string | null
}

/** The month as one stacked bar of spending per group, with the planned pace for today. */
export function BudgetSummary({ status, segments, actions, error }: BudgetSummaryProps) {
  const scale = Number(barScale(status)) || 1
  const title = status.has_budget ? `${spentPercent(status)} % del presupuesto` : 'Sin presupuesto'
  return (
    <Panel title={title} aside={actions ? <div className={styles.actions}>{actions}</div> : undefined}>
      <div className={styles.stackWrap}>
        <StackBar
          label="Gasto del periodo por grupo"
          segments={segments.map((segment) => ({
            key: segment.id,
            label: segment.name,
            color: segment.color,
            ratio: Number(segment.spent) / scale,
          }))}
        />
        {status.has_budget ? (
          <u className={styles.pace} style={{ left: `${plannedRatio(status) * 100}%` }} aria-hidden="true" />
        ) : null}
      </div>
      <Legend
        items={segments.map((segment) => ({
          key: segment.id,
          color: segment.color,
          label: `${segment.name} ${formatShort(segment.spent)}`,
        }))}
      />
      {error !== undefined ? (
        <div className={styles.formError}>
          <FormError>{error}</FormError>
        </div>
      ) : null}
    </Panel>
  )
}

interface HalvesPanelProps {
  halves: HalfView[]
  actions?: ReactNode
  error?: string | null
}

/** "Quincena": what was planned and spent in each half of the period. */
export function HalvesPanel({ halves, actions, error }: HalvesPanelProps) {
  return (
    <Panel title="Por quincena" aside={actions ? <div className={styles.actions}>{actions}</div> : undefined}>
      {halves.map((half) => {
        const ratio = half.planned > 0n ? Math.min(1, Number(half.spent) / Number(half.planned)) : half.spent > 0n ? 1 : 0
        return (
          <div key={half.label} className={half.over ? `${styles.half} ${styles.over}` : styles.half}>
            <div className={styles.lineHead}>
              <span>
                {half.label}
                {half.current ? <em className={styles.tag}>hoy</em> : null}
              </span>
              <span>
                <b>{formatMoney(half.spent)}</b> <span className="muted">de {formatShort(half.planned)} planeados</span>
              </span>
            </div>
            <div
              className={styles.track}
              style={{ '--c': 'var(--blue)' } as CSSProperties}
              role="meter"
              aria-label={`Quincena ${half.label}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(ratio * 100)}
              aria-valuetext={`${formatMoney(half.spent)} de ${formatMoney(half.planned)} planeados`}
            >
              <b style={{ width: `${ratio * 100}%` }} />
            </div>
            {half.over ? <p className={styles.overText}>Excedida en {formatMoney(half.spent - half.planned)}</p> : null}
          </div>
        )
      })}
      {error !== undefined ? (
        <div className={styles.formError}>
          <FormError>{error}</FormError>
        </div>
      ) : null}
    </Panel>
  )
}
