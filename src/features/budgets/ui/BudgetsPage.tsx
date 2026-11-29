import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { describeError } from '@/shared/api/errors'
import type { BudgetStatus, CategoryGroup } from '@/shared/api/types'
import { isISODate, todayISO } from '@/shared/lib/dates'
import { IconButton } from '@/shared/ui/atoms/Button'
import { Icon } from '@/shared/ui/atoms/Icon'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { SegmentedControl } from '@/shared/ui/molecules/SegmentedControl'
import { useCategories } from '@/features/categories/api/queries'
import { buildCategoryIndex } from '@/features/categories/model/categories'
import { useBudgetStatus } from '../api/queries'
import { budgetSub, budgetTitle, halfViews, lineGroups, spendingByGroup } from '../model/budget'
import { inheritedLabel, nextPeriodOn, periodLabel, previousPeriodOn } from '../model/period'
import { BudgetLinesView } from './BudgetLinesPanel'
import { BudgetSummary, HalvesPanel } from './BudgetSummary'
import styles from './Budgets.module.css'
import { UnbudgetedPanel } from './UnbudgetedPanel'

const VIEWS = [
  { value: 'mes', label: 'Mes' },
  { value: 'quincena', label: 'Quincena' },
] as const

type View = (typeof VIEWS)[number]['value']

/** Presupuestos: the period's lines against their spending. */
export function BudgetsPage() {
  const today = todayISO()
  const [search, setSearch] = useSearchParams()
  const requested = search.get('periodo')
  const on = requested && isISODate(requested) && requested < today ? requested : undefined
  const view: View = search.get('vista') === 'quincena' ? 'quincena' : 'mes'
  const status = useBudgetStatus(on)
  const categories = useCategories()

  const setParam = (key: string, value: string | null) =>
    setSearch(
      (current) => {
        const next = new URLSearchParams(current)
        if (value === null) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true },
    )

  if (!status.data || !categories.data) {
    return (
      <>
        <PageHeader title="Presupuestos" moreTo="/mas" />
        <Panel>
          <EmptyState>
            {status.error || categories.error ? describeError(status.error ?? categories.error) : 'Cargando…'}
          </EmptyState>
        </Panel>
      </>
    )
  }

  const next = nextPeriodOn(status.data, today)
  return (
    <>
      <PageHeader title={budgetTitle(status.data)} sub={budgetSub(status.data, today)} moreTo="/mas" />
      <div className={styles.toolbar}>
        <div className={styles.periodNav} role="group" aria-label="Periodo">
          <IconButton label="Periodo anterior" onClick={() => setParam('periodo', previousPeriodOn(status.data))}>
            <Icon name="back" size={20} />
          </IconButton>
          <strong>{periodLabel(status.data.period.starts_on, status.data.period.ends_on)}</strong>
          <IconButton
            label="Periodo siguiente"
            disabled={next === undefined}
            onClick={() => setParam('periodo', next ?? null)}
          >
            <Icon name="chev" size={20} />
          </IconButton>
        </div>
        <SegmentedControl
          className={styles.view}
          label="Vista"
          options={VIEWS}
          value={view}
          onChange={(value) => setParam('vista', value === 'mes' ? null : value)}
        />
      </div>
      {status.data.period.inherited_from ? (
        <p className={styles.inherited}>
          {inheritedLabel(status.data.period.inherited_from)}. La primera edición lo guarda para este periodo.
        </p>
      ) : null}
      <BudgetPeriod key={status.data.period.starts_on} status={status.data} groups={categories.data} view={view} today={today} />
    </>
  )
}

interface BudgetPeriodProps {
  status: BudgetStatus
  groups: CategoryGroup[]
  view: View
  today: string
}

function BudgetPeriod({ status, groups, view, today }: BudgetPeriodProps) {
  const index = useMemo(() => buildCategoryIndex(groups), [groups])
  return (
    <>
      {view === 'quincena' ? (
        <HalvesPanel halves={halfViews(status.halves, today)} />
      ) : (
        <BudgetSummary status={status} segments={spendingByGroup(status, groups)} />
      )}
      <div className={styles.layout}>
        <BudgetLinesView groups={lineGroups(status.lines, groups)} />
        <UnbudgetedPanel
          total={status.unbudgeted.total}
          categories={status.unbudgeted.categories}
          groupNameOf={(item) => (item.parent_id ? (index.get(item.parent_id)?.name ?? null) : null)}
          busyId={null}
        />
      </div>
    </>
  )
}
