import type { CSSProperties } from 'react'
import type { GroupSpending, NetWorth } from '@/shared/api/types'
import { cx } from '@/shared/lib/cx'
import { BASE_CURRENCY, formatMoney, formatShort, type Minor, toMinor } from '@/shared/lib/money'
import { StackBar } from '@/shared/ui/molecules/StackBar'
import { EmptyState, Panel, PanelLink } from '@/shared/ui/molecules/Panel'
import type { Kpi } from '../model/pace'
import styles from './Dashboard.module.css'

export function Kpis({ items, className }: { items: Kpi[]; className?: string }) {
  return (
    <section className={cx(styles.kpis, className)} aria-label="Cifras del mes">
      {items.map((kpi) => (
        <div key={kpi.label} className={cx(styles.kpi, kpi.bad && styles.bad)}>
          <span>{kpi.label}</span>
          <b>{kpi.value}</b>
          <span>{kpi.note}</span>
        </div>
      ))}
    </section>
  )
}

export function NetWorthCard({ netWorth, className }: { netWorth?: NetWorth; className?: string }) {
  if (!netWorth) {
    return (
      <Panel className={className}>
        <span className="muted">Patrimonio</span>
      </Panel>
    )
  }
  const assets = toMinor(netWorth.assets, BASE_CURRENCY)
  const liabilities = toMinor(netWorth.liabilities, BASE_CURRENCY)
  return (
    <PanelLink to="/cuentas" className={cx(styles.worth, className)}>
      <span className="muted">Patrimonio</span>
      <span className={styles.big}>{formatMoney(toMinor(netWorth.net_worth, BASE_CURRENCY))}</span>
      <span className="muted small">
        Activos {formatShort(assets)} · Tarjetas {formatShort(liabilities)}
      </span>
    </PanelLink>
  )
}

interface SpendingByGroupProps {
  groups: GroupSpending[]
  total: Minor
  colorOf: (groupId: number, name: string) => string
  className?: string
}

/** This month's spending per category group, each in its metro-line colour. */
export function SpendingByGroup({ groups, total, colorOf, className }: SpendingByGroupProps) {
  const positive = groups
    .map((group) => ({ ...group, value: toMinor(group.amount, BASE_CURRENCY) }))
    .filter((group) => group.value > 0n)
  const largest = Number(positive[0]?.value ?? 1n) || 1
  const sum = Number(total > 0n ? total : 1n)
  return (
    <Panel title="Gasto por grupo" aside={<span className={styles.figure}>{formatMoney(total)}</span>} className={className}>
      {positive.length === 0 ? (
        <EmptyState>Aún no hay gastos este mes.</EmptyState>
      ) : (
        <>
          <div className={styles.stack}>
            <StackBar
              label="Gasto del mes por grupo"
              segments={positive.map((group) => ({
                key: group.category_id,
                label: group.name,
                color: colorOf(group.category_id, group.name),
                ratio: Number(group.value) / sum,
              }))}
            />
          </div>
          {positive.map((group) => (
            <div key={group.category_id} className={styles.bar}>
              <span>{group.name}</span>
              <i
                style={
                  {
                    '--c': colorOf(group.category_id, group.name),
                    width: `${Math.max(2, (Number(group.value) / largest) * 100)}%`,
                  } as CSSProperties
                }
              />
              <span className={styles.figure}>{formatShort(group.value)}</span>
            </div>
          ))}
        </>
      )}
    </Panel>
  )
}
