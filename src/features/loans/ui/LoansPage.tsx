import { describeError } from '@/shared/api/errors'
import { useSheetParams } from '@/shared/hooks/useSheetParams'
import { Button } from '@/shared/ui/atoms/Button'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { showToast } from '@/shared/ui/molecules/toast-store'
import { useAccounts } from '@/features/accounts/api/queries'
import { useCategories } from '@/features/categories/api/queries'
import { useArchiveLoan, useCreateLoan, useLoans, useUpdateLoan } from '../api/queries'
import { loanCategories, loansSub, loansTitle, payingAccounts, toCreateLoanBody, toUpdateLoanBody } from '../model/loans'
import { LoanCard } from './LoanCard'
import { LoanSheet } from './LoanSheet'
import styles from './Loans.module.css'

const BACK = { to: '/mas', label: 'Más', mobileOnly: true }

/** Créditos: what goes out in installments each month and how many are left. */
export function LoansPage() {
  const loans = useLoans()
  const accounts = useAccounts()
  const categories = useCategories()
  const create = useCreateLoan()
  const update = useUpdateLoan()
  const archive = useArchiveLoan()
  const { params, openSheet, closeSheet } = useSheetParams()
  const add = (
    <Button size="sm" onClick={() => openSheet({ credito: 'nuevo' })}>
      + Nuevo crédito
    </Button>
  )

  if (!loans.data) {
    return (
      <>
        <PageHeader title="Créditos" back={BACK} actions={add} />
        <Panel>
          <EmptyState>{loans.error ? describeError(loans.error) : 'Cargando…'}</EmptyState>
        </Panel>
      </>
    )
  }

  const list = loans.data
  const accountName = (id: number | null) => accounts.data?.find((account) => account.id === id)?.name
  const sheet = params.get('credito')
  const editing = sheet && sheet !== 'nuevo' ? list.loans.find((loan) => loan.id === Number(sheet)) : undefined
  const formReady = accounts.data && categories.data
  const choices = loanCategories(categories.data ?? [])
  const payers = payingAccounts(accounts.data ?? [])

  return (
    <>
      <PageHeader
        title={loansTitle(list)}
        sub={list.loans.length ? loansSub(list) : undefined}
        back={BACK}
        actions={add}
      />
      {list.loans.length === 0 ? (
        <Panel className={styles.empty}>
          <EmptyState>Aún no tienes créditos. Crea la ficha de uno para ver cuántas cuotas faltan.</EmptyState>
        </Panel>
      ) : (
        <div className={styles.grid}>
          {list.loans.map((loan) => (
            <LoanCard
              key={loan.id}
              loan={loan}
              accountName={accountName(loan.account_id)}
              onEdit={() => openSheet({ credito: String(loan.id) })}
            />
          ))}
        </div>
      )}
      <Panel title="Cómo se registran">
        <p className="muted">
          Cada cuota es un gasto en su categoría por el valor que te debitan, sin separar capital, intereses ni seguro.
          Así aparece en tus presupuestos y reportes como cualquier otro gasto. La ficha solo lleva la cuenta de cuotas
          por calendario y no toca ningún saldo ni el patrimonio.
        </p>
      </Panel>
      {sheet === 'nuevo' && formReady ? (
        <LoanSheet
          categories={choices}
          accounts={payers}
          onSubmit={(values) =>
            create.mutateAsync(toCreateLoanBody(values)).then((loan) =>
              showToast({
                message: loan.recurrence_id
                  ? `Crédito “${loan.name}” creado y agregado a próximos pagos`
                  : `Crédito “${loan.name}” creado`,
              }),
            )
          }
          onClose={closeSheet}
        />
      ) : null}
      {editing && formReady ? (
        <LoanSheet
          key={editing.id}
          loan={editing}
          categories={choices}
          accounts={payers}
          onSubmit={(values) =>
            update
              .mutateAsync({ id: editing.id, body: toUpdateLoanBody(values) })
              .then(() => showToast({ message: 'Crédito actualizado' }))
          }
          onArchive={() =>
            archive.mutateAsync(editing.id).then(() => showToast({ message: `Crédito “${editing.name}” archivado` }))
          }
          onClose={closeSheet}
        />
      ) : null}
    </>
  )
}
