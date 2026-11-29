import { describeError } from '@/shared/api/errors'
import { useSheetParams } from '@/shared/hooks/useSheetParams'
import { todayISO } from '@/shared/lib/dates'
import { Button } from '@/shared/ui/atoms/Button'
import { Station } from '@/shared/ui/atoms/Station'
import { ListRow, RowList } from '@/shared/ui/molecules/ListRow'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { showToast } from '@/shared/ui/molecules/toast-store'
import { useAccounts } from '@/features/accounts/api/queries'
import { useCategories } from '@/features/categories/api/queries'
import { buildCategoryIndex } from '@/features/categories/model/categories'
import { useCreateRecurrence, useRecurrences } from '../api/recurrences'
import { recurrenceRow, templateAccounts, toCreateRecurrenceBody } from '../model/recurrences'
import { RecurrenceSheet } from './RecurrenceSheet'
import styles from './Upcoming.module.css'

/** Pagos recurrentes: the templates behind Próximos pagos. */
export function RecurrencesPage() {
  const recurrences = useRecurrences()
  const accounts = useAccounts(true)
  const categories = useCategories()
  const create = useCreateRecurrence()
  const { params, openSheet, closeSheet } = useSheetParams()
  const index = buildCategoryIndex(categories.data ?? [])
  const accountName = (id: number) => accounts.data?.find((account) => account.id === id)?.name
  const add = (
    <Button size="sm" onClick={() => openSheet({ plantilla: 'nueva' })}>
      + Nueva plantilla
    </Button>
  )
  const header = (
    <PageHeader
      title="Pagos recurrentes"
      sub="Salario, arriendo, suscripciones y aportes: aparecen en Próximos pagos para confirmarlos con un toque."
      back={{ to: '/mas', label: 'Más', mobileOnly: true }}
      actions={add}
    />
  )

  if (!recurrences.data) {
    return (
      <>
        {header}
        <Panel>
          <EmptyState>{recurrences.error ? describeError(recurrences.error) : 'Cargando…'}</EmptyState>
        </Panel>
      </>
    )
  }

  const visible = recurrences.data
  const sheet = params.get('plantilla')
  const ready = accounts.data && categories.data

  return (
    <>
      {header}
      <Panel>
        {visible.length === 0 ? (
          <EmptyState>Aún no tienes plantillas. Crea una para tu salario o tu arriendo.</EmptyState>
        ) : (
          <RowList>
            {visible.map((recurrence) => {
              const row = recurrenceRow(recurrence, accountName)
              const color = recurrence.category_id ? (index.get(recurrence.category_id)?.color ?? 'var(--mute)') : 'var(--mute)'
              return (
                <ListRow
                  key={recurrence.id}
                  leading={<Station color={color} variant={recurrence.kind === 'transfer' ? 'transfer' : 'default'} />}
                  title={row.title}
                  meta={row.meta}
                  trailing={<span className={row.income ? `${styles.amount} pos` : styles.amount}>{row.amount}</span>}
                />
              )
            })}
          </RowList>
        )}
      </Panel>
      <p className={styles.note}>
        Las plantillas no escriben en el libro: cada pago aparece en Próximos pagos y solo al confirmarlo se registra.
      </p>
      {sheet === 'nueva' && ready ? (
        <RecurrenceSheet
          accounts={templateAccounts(accounts.data ?? [])}
          groups={categories.data ?? []}
          today={todayISO()}
          onSubmit={(values, currency) =>
            create
              .mutateAsync(toCreateRecurrenceBody(values, currency))
              .then((created) => showToast({ message: `Plantilla “${created.name}” creada` }))
          }
          onClose={closeSheet}
        />
      ) : null}
    </>
  )
}
