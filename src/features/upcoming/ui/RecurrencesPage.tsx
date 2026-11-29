import { useState } from 'react'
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
import { useCreateRecurrence, useDeleteRecurrence, useRecurrences, useUpdateRecurrence } from '../api/recurrences'
import { recurrenceRow, templateAccounts, toCreateRecurrenceBody, toUpdateRecurrenceBody } from '../model/recurrences'
import { RecurrenceSheet } from './RecurrenceSheet'
import styles from './Upcoming.module.css'

/** Pagos recurrentes: the templates behind Próximos pagos (create, edit, pause, delete). */
export function RecurrencesPage() {
  const recurrences = useRecurrences()
  const accounts = useAccounts(true)
  const categories = useCategories()
  const create = useCreateRecurrence()
  const update = useUpdateRecurrence()
  const remove = useDeleteRecurrence()
  const { params, openSheet, closeSheet } = useSheetParams()
  const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set())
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

  const visible = recurrences.data.filter((recurrence) => !hidden.has(recurrence.id))
  const sheet = params.get('plantilla')
  const editing = sheet && sheet !== 'nueva' ? visible.find((recurrence) => recurrence.id === Number(sheet)) : undefined
  const ready = accounts.data && categories.data

  /** Hide the template now and delete it when the undo toast expires (movements stay). */
  const deleteLater = (id: number, name: string) => {
    setHidden((current) => new Set([...current, id]))
    closeSheet()
    const restore = () =>
      setHidden((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
    showToast({
      message: `Plantilla “${name}” eliminada`,
      action: { label: 'Deshacer', onAction: restore },
      onExpire: () =>
        remove.mutate(id, {
          onSettled: restore,
          onError: (error) => showToast({ message: `No se pudo eliminar: ${describeError(error)}` }),
        }),
    })
  }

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
                  onClick={() => openSheet({ plantilla: String(recurrence.id) })}
                />
              )
            })}
          </RowList>
        )}
      </Panel>
      <p className={styles.note}>
        Borrar una plantilla no borra los movimientos que ya registró. Para pausarla sin borrarla, desactívala.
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
      {editing && ready ? (
        <RecurrenceSheet
          key={editing.id}
          recurrence={editing}
          accounts={templateAccounts(accounts.data ?? [], [editing.account_id, editing.to_account_id ?? 0])}
          groups={categories.data ?? []}
          today={todayISO()}
          onSubmit={(values, currency) =>
            update
              .mutateAsync({ id: editing.id, body: toUpdateRecurrenceBody(values, currency) })
              .then(() => showToast({ message: 'Plantilla actualizada' }))
          }
          onDelete={() => deleteLater(editing.id, editing.name)}
          onClose={closeSheet}
        />
      ) : null}
    </>
  )
}
