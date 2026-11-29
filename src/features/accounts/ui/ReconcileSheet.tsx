import { type FormEvent, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { Account } from '@/shared/api/types'
import { formatAmountInput, formatSigned, type Minor } from '@/shared/lib/money'
import { Button } from '@/shared/ui/atoms/Button'
import { Input } from '@/shared/ui/atoms/Input'
import { Field } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { KeyValue } from '@/shared/ui/molecules/KeyValue'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import { isCard } from '../model/accounts'
import {
  describeDifference,
  displayedBalance,
  parseRealBalance,
  RECONCILIATION_DESCRIPTION,
  reconciliationDifference,
} from '../model/reconcile'
import styles from './Accounts.module.css'

interface ReconcileSheetProps {
  account: Account
  /** Records the adjustment for `difference` (never called with zero). */
  onSubmit: (difference: Minor) => Promise<unknown>
  onClose: () => void
}

const plusSigned = (minor: Minor, currency: string) => (minor > 0n ? '+' : '') + formatSigned(minor, currency)

/** "Conciliar saldo": type the real balance (or a card's real debt) and record the difference. */
export function ReconcileSheet({ account, onSubmit, onClose }: ReconcileSheetProps) {
  const card = isCard(account)
  const [input, setInput] = useState('')
  const [inputError, setInputError] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const current = displayedBalance(account)
  const real = input.trim() ? parseRealBalance(input, account) : null
  const difference = real === null ? null : reconciliationDifference(account, real)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (difference === null) {
      setInputError('Escribe un monto válido.')
      return
    }
    // Nothing to record: the summary already says the balance matches.
    if (difference === 0n) return
    setSaving(true)
    setServerError(null)
    try {
      await onSubmit(difference)
      onClose()
    } catch (error) {
      setServerError(describeError(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet label="Conciliar saldo" onClose={onClose}>
      <SheetHeader onClose={onClose}>
        <h2>Conciliar saldo</h2>
      </SheetHeader>
      <form onSubmit={(event) => void submit(event)} noValidate>
        <KeyValue label={card ? 'Deuda según la app' : 'Saldo según la app'}>
          {formatSigned(current, account.currency)}
        </KeyValue>
        <Field
          label={card ? 'Deuda real' : 'Saldo real'}
          hint={card ? 'La deuda que muestra el banco hoy.' : 'El saldo que muestra el banco hoy.'}
          error={inputError}
          className={styles.reconcileField}
        >
          <Input
            data-autofocus
            inputMode="decimal"
            value={input}
            placeholder={current >= 0n ? formatAmountInput(current, account.currency) : '0'}
            autoComplete="off"
            onChange={(event) => {
              setInput(event.target.value)
              setInputError(null)
            }}
            aria-invalid={inputError ? true : undefined}
          />
        </Field>
        <div className={styles.reconcileResult} role="status">
          {difference !== null ? (
            <>
              <KeyValue label="Diferencia">{plusSigned(difference, account.currency)}</KeyValue>
              <p>{describeDifference(account, difference)}</p>
            </>
          ) : null}
        </div>
        <p className={styles.panelNote}>
          Se registra un ajuste “{RECONCILIATION_DESCRIPTION}” con fecha de hoy. Los ajustes no cuentan como ingreso ni
          gasto.
        </p>
        <FormError>{serverError}</FormError>
        <Button type="submit" variant="primary" size="big" disabled={saving || difference === 0n}>
          Registrar ajuste
        </Button>
      </form>
    </Sheet>
  )
}
