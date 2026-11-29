import { useState } from 'react'
import { useAccounts, useCreateAccount, useNetWorth } from '../api/queries'
import { useExchangeRates } from '../api/exchange-rates'
import { useCardStatements, useFundsReport } from '../api/planning'
import { toCreateAccountBody } from '../model/account-form'
import { AccountFormSheet } from './AccountFormSheet'
import { AccountsView } from './AccountsView'

interface AccountsPageProps {
  /** Opens a prefilled transfer to pay the card, optionally from a fund (wired by the app). */
  onPayCard?: (cardId: number, fromId?: number) => void
}

export function AccountsPage({ onPayCard }: AccountsPageProps) {
  const accounts = useAccounts(true)
  const netWorth = useNetWorth()
  const rates = useExchangeRates('USD')
  const funds = useFundsReport()
  const statements = useCardStatements()
  const create = useCreateAccount()
  const [creating, setCreating] = useState(false)
  const all = accounts.data ?? []
  const active = all.filter((account) => !account.is_archived)

  return (
    <>
      <AccountsView
        accounts={active}
        archived={all.filter((account) => account.is_archived)}
        netWorth={netWorth.data}
        netWorthError={netWorth.error}
        latestRate={rates.data?.[0]}
        loading={accounts.isPending}
        error={accounts.error}
        onCreate={() => setCreating(true)}
        funds={funds.data?.funds}
        statements={statements.data?.cards}
        onPayCard={onPayCard}
      />
      {creating ? (
        <AccountFormSheet
          existingCount={all.length}
          onSubmit={(values) => create.mutateAsync(toCreateAccountBody(values))}
          onClose={() => setCreating(false)}
        />
      ) : null}
    </>
  )
}
