import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { describeError } from '@/shared/api/errors'
import type { BudgetLineStatus, BudgetStatus, CategoryGroup, UnbudgetedCategory } from '@/shared/api/types'
import { useSheetParams } from '@/shared/hooks/useSheetParams'
import { isISODate, todayISO } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatShort, toMinor } from '@/shared/lib/money'
import { Button, IconButton } from '@/shared/ui/atoms/Button'
import { Icon } from '@/shared/ui/atoms/Icon'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { SegmentedControl } from '@/shared/ui/molecules/SegmentedControl'
import { showToast } from '@/shared/ui/molecules/toast-store'
import { useCategories } from '@/features/categories/api/queries'
import { buildCategoryIndex } from '@/features/categories/model/categories'
import { useBudgetStatus, useDeleteBudgetLine, usePutBudgetLine, useReplaceBudgetLines } from '../api/queries'
import { budgetSub, budgetTitle, halfViews, lineGroups, spendingByGroup } from '../model/budget'
import {
  type DraftErrors,
  draftFromLines,
  draftGroups,
  hasErrors,
  type LineDraft,
  lineChoices,
  newRow,
  toLinesBody,
  validateDraft,
} from '../model/draft'
import { inheritedLabel, nextPeriodOn, periodLabel, previousPeriodOn } from '../model/period'
import { BudgetLinesEditor, BudgetLinesView } from './BudgetLinesPanel'
import { BudgetSummary, HalvesPanel } from './BudgetSummary'
import styles from './Budgets.module.css'
import { LineSheet } from './LineSheet'
import { UnbudgetedPanel } from './UnbudgetedPanel'

const FORM_ID = 'budget-lines'
const VIEWS = [
  { value: 'mes', label: 'Mes' },
  { value: 'quincena', label: 'Quincena' },
] as const
const NO_ERRORS: DraftErrors = { rows: {}, form: null }

type View = (typeof VIEWS)[number]['value']

/** Presupuestos: the period's lines against their spending, with "Editar montos" in place. */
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
      {/* Remount the period's view when it changes, so an open edit never leaks into another period. */}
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
  const { params, openSheet, closeSheet } = useSheetParams()
  const replace = useReplaceBudgetLines()
  const putLine = usePutBudgetLine()
  const deleteLine = useDeleteBudgetLine()
  const [draft, setDraft] = useState<LineDraft[] | null>(null)
  const [errors, setErrors] = useState<DraftErrors>(NO_ERRORS)
  const [serverError, setServerError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const startsOn = status.period.starts_on
  const index = useMemo(() => buildCategoryIndex(groups), [groups])
  const editing = draft !== null

  const startEditing = () => {
    setDraft(draftFromLines(status.lines))
    setErrors(NO_ERRORS)
    setServerError(null)
  }
  const stopEditing = () => {
    setDraft(null)
    setErrors(NO_ERRORS)
    setServerError(null)
  }
  const save = () => {
    if (!draft) return
    const found = validateDraft(draft, groups)
    setErrors(found)
    if (hasErrors(found)) return
    setServerError(null)
    replace.mutate(
      { startsOn, lines: toLinesBody(draft) },
      {
        onSuccess: () => {
          stopEditing()
          showToast({ message: 'Presupuesto actualizado' })
        },
        onError: (error) => setServerError(describeError(error)),
      },
    )
  }

  const create = (item: UnbudgetedCategory) => {
    setBusyId(item.category_id)
    putLine.mutate(
      { startsOn, categoryId: item.category_id, body: { amount: item.suggested_amount, behavior: 'variable', rollover: false } },
      {
        onSuccess: () =>
          showToast({
            message: `Presupuesto de ${formatShort(toMinor(item.suggested_amount, BASE_CURRENCY))} creado para ${item.name}`,
            action: {
              label: 'Deshacer',
              onAction: () =>
                deleteLine.mutate(
                  { startsOn, categoryId: item.category_id },
                  { onError: (error) => showToast({ message: `No se pudo deshacer: ${describeError(error)}` }) },
                ),
            },
          }),
        onError: (error) => showToast({ message: describeError(error) }),
        onSettled: () => setBusyId(null),
      },
    )
  }

  const removeLine = async (line: BudgetLineStatus, label: string) => {
    await deleteLine.mutateAsync({ startsOn, categoryId: line.category_id })
    showToast({
      message: `Línea ${label} quitada`,
      action: {
        label: 'Deshacer',
        onAction: () =>
          putLine.mutate(
            {
              startsOn,
              categoryId: line.category_id,
              body: { amount: line.amount, behavior: line.behavior, rollover: line.rollover },
            },
            { onError: (error) => showToast({ message: `No se pudo deshacer: ${describeError(error)}` }) },
          ),
      },
    })
  }

  const actions = editing ? (
    <>
      <Button size="sm" onClick={stopEditing} disabled={replace.isPending}>
        Cancelar
      </Button>
      <Button size="sm" variant="primary" type="submit" form={FORM_ID} disabled={replace.isPending}>
        Guardar montos
      </Button>
    </>
  ) : (
    <Button size="sm" onClick={startEditing}>
      Editar montos
    </Button>
  )
  const formError = editing ? (errors.form ?? serverError) : undefined

  const openId = Number(params.get('linea'))
  const openLine = status.lines.find((line) => line.category_id === openId)
  const openLabel = openLine ? (openLine.is_group ? `Todo ${openLine.name}` : openLine.name) : ''

  return (
    <>
      {view === 'quincena' ? (
        <HalvesPanel halves={halfViews(status.halves, today)} actions={actions} error={formError} />
      ) : (
        <BudgetSummary status={status} segments={spendingByGroup(status, groups)} actions={actions} error={formError} />
      )}
      <div className={styles.layout}>
        {draft ? (
          <BudgetLinesEditor
            formId={FORM_ID}
            groups={draftGroups(draft, index, groups.map((group) => group.id))}
            choices={lineChoices(groups, draft)}
            errors={errors}
            onChange={(row) => setDraft(draft.map((item) => (item.categoryId === row.categoryId ? row : item)))}
            onAdd={(categoryId) => setDraft([...draft, newRow(categoryId)])}
            onSubmit={save}
          />
        ) : (
          <BudgetLinesView
            groups={lineGroups(status.lines, groups)}
            onOpenLine={(categoryId) => openSheet({ linea: String(categoryId) })}
          />
        )}
        <UnbudgetedPanel
          total={status.unbudgeted.total}
          categories={status.unbudgeted.categories}
          groupNameOf={(item) => (item.parent_id ? (index.get(item.parent_id)?.name ?? null) : null)}
          onCreate={editing ? undefined : create}
          busyId={busyId}
        />
      </div>
      {openLine ? (
        <LineSheet
          key={openLine.category_id}
          line={openLine}
          label={openLabel}
          onSave={(body) =>
            putLine
              .mutateAsync({ startsOn, categoryId: openLine.category_id, body })
              .then(() => showToast({ message: `Línea ${openLabel} actualizada` }))
          }
          onRemove={() => removeLine(openLine, openLabel)}
          onClose={closeSheet}
        />
      ) : null}
    </>
  )
}
