import { type FormEvent, useState } from 'react'
import type { Account, CategoryGroup, ExchangeRate, Transaction } from '@/shared/api/types'
import { BASE_CURRENCY, formatMoney, impliedRate, parseAmount } from '@/shared/lib/money'
import { Button } from '@/shared/ui/atoms/Button'
import { Input, Select } from '@/shared/ui/atoms/Input'
import { Field } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { SegmentedControl } from '@/shared/ui/molecules/SegmentedControl'
import { SheetHeader } from '@/shared/ui/molecules/Sheet'
import { Toggle } from '@/shared/ui/molecules/Toggle'
import { convertWithRate, rateOn } from '@/features/accounts/model/rates'
import { selectableCategories } from '@/features/categories/model/categories'
import { defaultTransferTarget, frequentCategories } from '../model/defaults'
import {
  buildSubmission,
  categoryKindOf,
  type Context,
  type Draft,
  draftCurrency,
  emptyLines,
  ENTRY_KINDS,
  type EntryKind,
  isCrossCurrency,
  MAX_DESCRIPTION,
  remainingLabel,
  splitRemaining,
  type Submission,
  switchKind,
} from '../model/draft'
import { parseQuickText } from '../model/quick-text'
import { AccountChips, CategoryPicker, SplitLines } from './EntryPickers'
import styles from './EntrySheet.module.css'

interface EntryFormProps {
  editing: boolean
  initial: Draft
  /** Accounts that can be chosen (active ones, plus the edited movement's own). */
  accounts: Account[]
  ctx: Context
  groups: CategoryGroup[]
  recent: Transaction[]
  rates: ExchangeRate[]
  defaultIncomeAccount: number | null
  saving: boolean
  serverError: string | null
  onSubmit: (draft: Draft, submission: Submission) => void
  onClose: () => void
}

const SUFFIX = /[km]/i

export function EntryForm({
  editing,
  initial,
  accounts,
  ctx,
  groups,
  recent,
  rates,
  defaultIncomeAccount,
  saving,
  serverError,
  onSubmit,
  onClose,
}: EntryFormProps) {
  const [draft, setDraft] = useState(initial)
  const [quickText, setQuickText] = useState('')
  const [error, setError] = useState<string | null>(null)
  // Any edit clears the previous validation message so it never contradicts the live state.
  const set = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }))
    setError(null)
  }

  const transfer = draft.kind === 'transfer'
  const currency = draftCurrency(draft, ctx)
  const amount = parseAmount(draft.amount, currency)
  const cross = isCrossCurrency(draft, ctx)
  const target = draft.toAccountId !== null ? ctx.accounts.get(draft.toAccountId) : undefined
  const toAmount = target ? parseAmount(draft.toAmount, target.currency) : null
  const kindOptions = selectableCategories(groups, categoryKindOf(draft.kind))
  const frequent = frequentCategories(recent, kindOptions, 8)
  const selected = draft.categoryId !== null ? ctx.categories.get(draft.categoryId) : undefined
  if (selected && selected.kind === categoryKindOf(draft.kind) && !frequent.some((c) => c.id === selected.id)) {
    frequent.unshift(selected)
  }
  const defaults = {
    income: defaultIncomeAccount,
    transferTarget: (from: number | null) => defaultTransferTarget(from, accounts),
  }

  let preview = ''
  if (amount !== null && amount > 0n) {
    if (SUFFIX.test(draft.amount)) preview = `= ${formatMoney(amount, currency)}`
    else if (currency !== BASE_CURRENCY && !transfer) {
      const rate = rateOn(rates, draft.date)
      preview = rate
        ? `≈ ${formatMoney(convertWithRate(amount, rate))} con la TRM del día`
        : 'No hay tasa de cambio registrada para esa fecha.'
    }
  }
  const implied =
    cross && target && amount !== null && toAmount !== null ? impliedRate(amount, currency, toAmount, target.currency) : null
  const remaining = draft.split ? splitRemaining(draft, ctx) : null

  const changeKind = (kind: EntryKind) => {
    setDraft((current) => switchKind(current, kind, ctx, defaults))
    setError(null)
  }

  const applyQuickText = (event: FormEvent) => {
    event.preventDefault()
    if (!quickText.trim()) return
    const result = parseQuickText(quickText, accounts, groups)
    setDraft((current) => {
      let next = { ...current }
      if (result.category) {
        const kind: EntryKind =
          result.category.kind === 'income' ? 'income' : current.kind === 'refund' ? 'refund' : 'expense'
        next = switchKind(next, kind, ctx, defaults)
        next.categoryId = result.category.id
        next.split = false
      }
      if (result.amount) next.amount = result.amount
      if (result.accountId !== undefined) next.accountId = result.accountId
      if (result.description) next.description = result.description.slice(0, MAX_DESCRIPTION)
      return next
    })
    setQuickText('')
    setError(
      !result.amount
        ? 'No encontré el monto: escríbelo arriba.'
        : !result.category
          ? 'No reconocí la categoría: elígela abajo.'
          : null,
    )
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const built = buildSubmission(draft, ctx)
    if (!built.ok) {
      setError(built.error)
      return
    }
    setError(null)
    onSubmit(draft, built.submission)
  }

  const accountOption = (account: Account) => (
    <option key={account.id} value={account.id}>
      {account.name} ({account.currency})
    </option>
  )

  return (
    <>
      <SheetHeader onClose={onClose}>
        <h2>{editing ? 'Editar movimiento' : 'Nuevo movimiento'}</h2>
      </SheetHeader>
      {editing ? null : (
        <>
          <SegmentedControl label="Tipo de movimiento" options={ENTRY_KINDS} value={draft.kind} onChange={changeKind} />
          <form className={styles.quick} onSubmit={applyQuickText}>
            <Input
              placeholder="Escribe: 45k almuerzo visa"
              aria-label="Registro por texto"
              autoComplete="off"
              value={quickText}
              onChange={(event) => setQuickText(event.target.value)}
            />
            <Button type="submit">Usar</Button>
          </form>
        </>
      )}
      <form onSubmit={submit} noValidate>
        <div className={styles.amount}>
          <span className={styles.currency} aria-hidden="true">
            {currency === 'USD' ? 'US$' : '$'}
          </span>
          <input
            data-autofocus
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            aria-label="Monto"
            value={draft.amount}
            onChange={(event) => set({ amount: event.target.value })}
          />
        </div>
        <p className={styles.preview} aria-live="polite">
          {preview}
        </p>

        {transfer ? (
          <>
            <div className={styles.two}>
              <Field label="Desde">
                <Select
                  value={draft.accountId ?? ''}
                  onChange={(event) => set({ accountId: Number(event.target.value) })}
                >
                  {accounts.map(accountOption)}
                </Select>
              </Field>
              <Field label="Hacia">
                <Select
                  value={draft.toAccountId ?? ''}
                  onChange={(event) => set({ toAccountId: Number(event.target.value) })}
                >
                  {accounts.map(accountOption)}
                </Select>
              </Field>
            </div>
            {cross && target ? (
              <>
                <Field label={`Recibes en ${target.currency}`}>
                  <Input
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    value={draft.toAmount}
                    onChange={(event) => set({ toAmount: event.target.value })}
                  />
                </Field>
                <p className={styles.preview} aria-live="polite">
                  {implied !== null
                    ? `Tasa implícita: ${formatMoney(implied)} por dólar`
                    : 'La tasa queda implícita con los dos montos.'}
                </p>
              </>
            ) : null}
          </>
        ) : (
          <>
            {draft.split ? null : (
              <CategoryPicker
                frequent={frequent}
                groups={kindOptions}
                value={draft.categoryId}
                onChange={(categoryId) => set({ categoryId })}
              />
            )}
            <AccountChips accounts={accounts} value={draft.accountId} onChange={(accountId) => set({ accountId })} />
          </>
        )}

        <div className={styles.two}>
          <Field label="Fecha">
            <Input type="date" value={draft.date} onChange={(event) => set({ date: event.target.value })} />
          </Field>
          <Field label="Descripción">
            <Input
              value={draft.description}
              placeholder={transfer ? 'Pago tarjeta' : 'Almuerzo'}
              maxLength={MAX_DESCRIPTION}
              autoComplete="off"
              onChange={(event) => set({ description: event.target.value })}
            />
          </Field>
        </div>

        {draft.kind === 'expense' && !editing ? (
          <>
            <Toggle
              checked={draft.split}
              onChange={(split) => set({ split, lines: draft.lines.length ? draft.lines : emptyLines() })}
            >
              Dividir entre categorías
            </Toggle>
            {draft.split ? (
              <SplitLines
                lines={draft.lines}
                groups={kindOptions}
                remainingText={remainingLabel(remaining, currency)}
                assigned={remaining === 0n}
                onChange={(lines) => set({ lines })}
              />
            ) : null}
          </>
        ) : null}

        <FormError>{error ?? serverError}</FormError>
        <Button type="submit" variant="primary" size="big" disabled={saving}>
          {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Guardar'}
        </Button>
      </form>
    </>
  )
}
