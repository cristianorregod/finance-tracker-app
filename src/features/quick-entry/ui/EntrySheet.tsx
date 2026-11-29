import { useMemo } from 'react'
import { describeError } from '@/shared/api/errors'
import type { Account, CardStatement, FundsReport } from '@/shared/api/types'
import { todayISO } from '@/shared/lib/dates'
import { formatAmountInput, toMinor } from '@/shared/lib/money'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import { showToast } from '@/shared/ui/molecules/toast-store'
import { useAccounts } from '@/features/accounts/api/queries'
import { useExchangeRates } from '@/features/accounts/api/exchange-rates'
import { useCardStatements, useFundsReport } from '@/features/accounts/api/planning'
import { cardPaymentAmount } from '@/features/accounts/model/cards'
import { useCategories } from '@/features/categories/api/queries'
import { buildCategoryIndex } from '@/features/categories/model/categories'
import { useRecentTransactions, useTransaction } from '@/features/transactions/api/queries'
import { useCreateEntry, useEntryUndo, useUpdateEntry } from '../api/mutations'
import { defaultAccount, defaultTransferTarget, rememberAccount } from '../model/defaults'
import {
  type Context,
  type Draft,
  draftFromTransaction,
  emptyLines,
  type EntryKind,
  restoreBody,
  SAVED_MESSAGES,
  type Submission,
  toUpdateBody,
} from '../model/draft'
import { EntryForm } from './EntryForm'
import styles from './EntrySheet.module.css'

export type EntryRequest =
  | {
      mode: 'create'
      kind: EntryKind
      fromId?: number
      toId?: number
      /** API decimal string in the source account's currency. */
      amount?: string
      description?: string
      /**
       * Prefill a transfer that pays this card: its estimated amount due, or the share of the
       * statement that the paying fund owes when `fromId` is a fund.
       */
      payCardId?: number
    }
  | { mode: 'edit'; id: number }

interface EntrySheetProps {
  request: EntryRequest
  onClose: () => void
}

interface PaymentReports {
  statements?: CardStatement[]
  funds?: FundsReport['funds']
}

function initialDraft(
  request: Extract<EntryRequest, { mode: 'create' }>,
  accounts: Account[],
  reports: PaymentReports,
): Draft {
  const active = accounts.filter((account) => !account.is_archived)
  const card = request.payCardId ? active.find((account) => account.id === request.payCardId) : undefined
  const kind: EntryKind = card ? 'transfer' : request.kind
  const remembered = defaultAccount(kind, active)
  const payer =
    active.find((account) => account.id === remembered && account.type !== 'credit_card') ??
    active.find((account) => account.type !== 'credit_card' && account.currency === card?.currency)
  const accountId = request.fromId ?? (card ? (payer?.id ?? null) : remembered)
  const source = active.find((account) => account.id === accountId)
  const toAccountId =
    kind === 'transfer' ? (card?.id ?? request.toId ?? defaultTransferTarget(accountId, active)) : null
  const currency = source?.currency ?? 'COP'
  const statement = card ? reports.statements?.find((item) => item.account_id === card.id) : undefined
  const fundCard = card
    ? reports.funds?.find((fund) => fund.account_id === accountId)?.cards.find((item) => item.account_id === card.id)
    : undefined
  const due = card ? cardPaymentAmount(card, statement, fundCard) : 0n
  const amount = card
    ? due > 0n
      ? formatAmountInput(due, card.currency)
      : ''
    : request.amount
      ? formatAmountInput(toMinor(request.amount, currency), currency)
      : ''
  return {
    kind,
    amount,
    categoryId: null,
    accountId,
    toAccountId,
    toAmount: '',
    date: todayISO(),
    description: card ? `Pago tarjeta ${card.name}` : (request.description ?? ''),
    split: false,
    lines: emptyLines(),
  }
}

/** The capture sheet: new movements (with quick text, split and transfers) and edits. */
export function EntrySheet({ request, onClose }: EntrySheetProps) {
  const editing = request.mode === 'edit'
  const accounts = useAccounts(true)
  const categories = useCategories()
  const recent = useRecentTransactions(100)
  const rates = useExchangeRates('USD')
  const original = useTransaction(editing ? request.id : null)
  const paying = request.mode === 'create' && Boolean(request.payCardId)
  const statements = useCardStatements(paying)
  const funds = useFundsReport(paying)
  const create = useCreateEntry()
  const update = useUpdateEntry()
  const { removeCreated, restore } = useEntryUndo()
  const title = editing ? 'Editar movimiento' : 'Nuevo movimiento'

  const ctx = useMemo<Context>(
    () => ({
      accounts: new Map((accounts.data ?? []).map((account) => [account.id, account])),
      categories: buildCategoryIndex(categories.data ?? []),
    }),
    [accounts.data, categories.data],
  )

  // A card payment waits for the statements so the amount is prefilled once; a failed report
  // falls back to the current debt.
  const reportsPending = paying && ((statements.isPending && !statements.error) || (funds.isPending && !funds.error))
  const loading = !accounts.data || !categories.data || (editing && !original.data) || reportsPending
  const loadError = accounts.error ?? categories.error ?? original.error
  const notEditable = editing && original.data && (original.data.group_id || original.data.kind === 'adjustment')

  if (loading || loadError || notEditable) {
    return (
      <Sheet label={title} onClose={onClose}>
        <SheetHeader onClose={onClose}>
          <h2>{title}</h2>
        </SheetHeader>
        <p className={styles.loading}>
          {loadError
            ? describeError(loadError)
            : notEditable
              ? 'Este movimiento no se edita aquí: elimínalo y regístralo de nuevo.'
              : 'Cargando…'}
        </p>
      </Sheet>
    )
  }

  const all = accounts.data ?? []
  const usedIds = new Set(original.data?.entries.map((entry) => entry.account_id) ?? [])
  const choosable = all.filter((account) => !account.is_archived || usedIds.has(account.id))
  const initial =
    request.mode === 'edit' && original.data ? draftFromTransaction(original.data) : initialDraft(request as Extract<EntryRequest, { mode: 'create' }>, all, {
          statements: statements.data?.cards,
          funds: funds.data?.funds,
        })

  const onSubmit = (draft: Draft, submission: Submission) => {
    if (request.mode === 'edit' && original.data) {
      const before = original.data
      update.mutate(
        { id: request.id, body: toUpdateBody(submission) },
        {
          onSuccess: () => {
            onClose()
            showToast({
              message: 'Cambios guardados',
              action: { label: 'Deshacer', onAction: () => void restore(before.id, restoreBody(before)) },
            })
          },
        },
      )
      return
    }
    create.mutate(submission, {
      onSuccess: (created) => {
        if (draft.accountId !== null) rememberAccount(draft.kind, draft.accountId)
        onClose()
        showToast({
          message: created.length > 1 ? `Compra dividida guardada en ${created.length} líneas` : SAVED_MESSAGES[draft.kind],
          action: { label: 'Deshacer', onAction: () => void removeCreated(created) },
        })
      },
    })
  }

  const mutationError = create.error ?? update.error
  return (
    <Sheet label={title} onClose={onClose}>
      <EntryForm
        editing={editing}
        initial={initial}
        accounts={choosable}
        ctx={ctx}
        groups={categories.data ?? []}
        recent={recent.data ?? []}
        rates={rates.data ?? []}
        defaultIncomeAccount={defaultAccount('income', all)}
        saving={create.isPending || update.isPending}
        serverError={mutationError ? describeError(mutationError) : null}
        onSubmit={onSubmit}
        onClose={onClose}
      />
    </Sheet>
  )
}
