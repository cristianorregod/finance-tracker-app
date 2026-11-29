import { type ReactNode, useMemo } from 'react'
import { Link } from 'react-router'
import { describeError } from '@/shared/api/errors'
import { useSheetParams } from '@/shared/hooks/useSheetParams'
import { addMonths, formatMonthName, todayISO } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatShort, toMinor } from '@/shared/lib/money'
import { Legend } from '@/shared/ui/molecules/StackBar'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { useNetWorth } from '@/features/accounts/api/queries'
import { useBudgetSettings, useBudgetStatus } from '@/features/budgets/api/queries'
import { useCategories } from '@/features/categories/api/queries'
import { groupColor } from '@/features/categories/model/categories'
import { useLookups } from '@/features/transactions/api/lookups'
import { useRecentTransactions } from '@/features/transactions/api/queries'
import { TransactionFeed } from '@/features/transactions/ui/TransactionFeed'
import { useCashFlow, useDailySpending, useSpending } from '../api/queries'
import { cumulativeFromDaily, monthlyFlows, monthWindow, spendingHeadline } from '../model/month'
import { budgetKpis, paceHeadline, paceSub, plannedSeries } from '../model/pace'
import { CashFlowChart } from './CashFlowChart'
import styles from './Dashboard.module.css'
import { Kpis, NetWorthCard, SpendingByGroup } from './DashboardSections'
import { PaceChart } from './PaceChart'

/**
 * Inicio. With a budget: the pace of the period against the plan. Without one: this month
 * against the same point last month. Plus net worth, upcoming payments and recent movements.
 */
interface DashboardPageProps {
  /** The upcoming payments panel (wired by the app from the upcoming feature). */
  upcoming?: ReactNode
}

export function DashboardPage({ upcoming }: DashboardPageProps) {
  const period = useMemo(() => monthWindow(todayISO()), [])
  const status = useBudgetStatus()
  const settings = useBudgetSettings()
  const budget = status.data?.has_budget ? status.data : null
  // Wait for the budget status before choosing what to compare against.
  const ready = Boolean(status.data || status.error)
  const range = budget
    ? { from: budget.period.starts_on, to: budget.period.ends_on < period.today ? budget.period.ends_on : period.today }
    : { from: period.monthStart, to: period.today }

  const spending = useSpending(range.from, range.to, ready)
  const previousSpending = useSpending(period.previousStart, period.previousSameDay, ready && !budget)
  const daily = useDailySpending(range.from, range.to, ready)
  const previousDaily = useDailySpending(period.previousStart, period.previousEnd, ready && !budget)
  const cashFlow = useCashFlow(addMonths(period.monthStart, -5), period.today)
  const netWorth = useNetWorth()
  const categories = useCategories()
  const recent = useRecentTransactions(20)
  const { lookups } = useLookups()
  const { openSheet } = useSheetParams()

  const spent = spending.data ? toMinor(spending.data.total, BASE_CURRENCY) : null
  const previous = previousSpending.data ? toMinor(previousSpending.data.total, BASE_CURRENCY) : null
  const flows = cashFlow.data ? monthlyFlows(cashFlow.data) : []
  const thisMonth = flows.at(-1)
  const monthName = formatMonthName(period.today)
  const previousMonthName = formatMonthName(period.previousStart).toLowerCase()

  const title = budget
    ? paceHeadline(budget)
    : spent !== null && previous !== null
      ? spendingHeadline(spent, previous)
      : monthName
  const sub = budget
    ? paceSub(budget, settings.data?.fixed_ramp_days)
    : `${monthName} · día ${period.day} de ${period.days}. Comparado con el 1 al ${Math.min(period.day, period.previousDays)} de ${previousMonthName}.`

  const current = daily.data ? cumulativeFromDaily(daily.data.days) : null
  const reference = budget ? plannedSeries(budget.planned_by_day) : previousDaily.data ? cumulativeFromDaily(previousDaily.data.days) : null
  const chartError = daily.error ?? (budget ? null : previousDaily.error)
  const groupColors = useMemo(() => {
    const byId = new Map((categories.data ?? []).map((group) => [group.id, groupColor(group)]))
    return (id: number, name: string) => byId.get(id) ?? groupColor({ id, name, color: null })
  }, [categories.data])

  const kpis = budget
    ? budgetKpis(budget)
    : [
        { label: 'Gastado', value: spent !== null ? formatShort(spent) : '…', note: 'este mes' },
        { label: 'Mes pasado', value: previous !== null ? formatShort(previous) : '…', note: `al día ${period.day}` },
        { label: 'Ingresos', value: thisMonth ? formatShort(thisMonth.income) : '…', note: 'este mes' },
        {
          label: 'Flujo neto',
          value: thisMonth ? formatShort(thisMonth.net) : '…',
          note: 'ingresos − gastos',
          bad: thisMonth ? thisMonth.net < 0n : false,
        },
      ]

  return (
    <>
      <PageHeader title={title} sub={sub} moreTo="/mas" />
      <div className={styles.dash}>
        <div className={styles.col}>
          <Panel
            className={styles.o1}
            title={budget ? 'Ritmo del presupuesto' : 'Ritmo del mes'}
            aside={
              <Legend
                items={
                  budget
                    ? [
                        { key: 'now', label: 'Gastado', color: 'var(--blue)' },
                        { key: 'plan', label: 'Ritmo planeado', dashed: true },
                      ]
                    : [
                        { key: 'now', label: 'Este mes', color: 'var(--blue)' },
                        { key: 'before', label: 'Mes pasado', dashed: true },
                      ]
                }
              />
            }
          >
            {chartError ? (
              <EmptyState>{describeError(chartError)}</EmptyState>
            ) : current && reference ? (
              <PaceChart
                current={current}
                reference={reference}
                mode={budget ? 'budget' : 'month'}
                days={budget ? budget.period.days : period.days}
                startsOn={budget ? budget.period.starts_on : period.monthStart}
              />
            ) : (
              <EmptyState>Cargando…</EmptyState>
            )}
          </Panel>
          <Kpis className={styles.o2} items={kpis} />
          <Panel
            className={styles.o7}
            title="Ingresos y gastos por mes"
            aside={
              <Legend
                items={[
                  { key: 'in', label: 'Ingresos', color: 'var(--green)' },
                  { key: 'out', label: 'Gastos', color: 'var(--ink)' },
                ]}
              />
            }
          >
            {cashFlow.error ? <EmptyState>{describeError(cashFlow.error)}</EmptyState> : <CashFlowChart months={flows} />}
          </Panel>
          <Panel className={styles.o5} title="Últimos movimientos" aside={<Link to="/movimientos">Ver todos</Link>}>
            {recent.data && recent.data.length === 0 ? (
              <EmptyState>Aún no hay movimientos. Usa + para registrar el primero.</EmptyState>
            ) : (
              <TransactionFeed
                transactions={recent.data ?? []}
                lookups={lookups}
                byDay={false}
                limit={6}
                onOpen={(item) => openSheet({ tx: String(item.members[0]?.id) })}
              />
            )}
          </Panel>
        </div>
        <div className={styles.col}>
          <NetWorthCard className={styles.o6} netWorth={netWorth.data} />
          {upcoming ? <div className={styles.o4}>{upcoming}</div> : null}
          {spending.data ? (
            <SpendingByGroup
              className={styles.o3}
              groups={spending.data.groups}
              total={spent ?? 0n}
              colorOf={groupColors}
            />
          ) : null}
        </div>
      </div>
    </>
  )
}
