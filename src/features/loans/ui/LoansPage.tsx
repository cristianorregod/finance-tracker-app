import { describeError } from '@/shared/api/errors'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { useAccounts } from '@/features/accounts/api/queries'
import { useLoans } from '../api/queries'
import { loansSub, loansTitle } from '../model/loans'
import { LoanCard } from './LoanCard'
import styles from './Loans.module.css'

const BACK = { to: '/mas', label: 'Más', mobileOnly: true }

/** Créditos: what goes out in installments each month and how many are left. */
export function LoansPage() {
  const loans = useLoans()
  const accounts = useAccounts()

  if (!loans.data) {
    return (
      <>
        <PageHeader title="Créditos" back={BACK} />
        <Panel>
          <EmptyState>{loans.error ? describeError(loans.error) : 'Cargando…'}</EmptyState>
        </Panel>
      </>
    )
  }

  const list = loans.data
  const accountName = (id: number | null) => accounts.data?.find((account) => account.id === id)?.name

  return (
    <>
      <PageHeader title={loansTitle(list)} sub={list.loans.length ? loansSub(list) : undefined} back={BACK} />
      {list.loans.length === 0 ? (
        <Panel className={styles.empty}>
          <EmptyState>Aún no tienes créditos.</EmptyState>
        </Panel>
      ) : (
        <div className={styles.grid}>
          {list.loans.map((loan) => (
            <LoanCard key={loan.id} loan={loan} accountName={accountName(loan.account_id)} />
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
    </>
  )
}
